import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const TOTAL_DURATION_SEC = 4.0;
const FADE_START_SEC = 3.55;

/**
 * Deterministic PRNG for reproducible particle placement and fluid stagger.
 */
function createRng(seed = 202604) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Samples crisp serif "SR" glyph contours, interior fill, and subtle
 * left/right side dispersion coordinates using offscreen 2D canvas math.
 */
function sampleSRGlyphs(viewWidth, viewHeight) {
  const rng = createRng(84217);
  const sampleW = 1024;
  const sampleH = 512;

  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, sampleW, sampleH);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const fontSize = 310;
  ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, "Times New Roman", serif`;

  const sMetrics = ctx.measureText('S');
  const rMetrics = ctx.measureText('R');
  const letterGap = 24;
  const totalTextWidth = sMetrics.width + letterGap + rMetrics.width;

  const startX = (sampleW - totalTextWidth) / 2;
  const centerY = sampleH / 2 + 10;

  ctx.fillText('S', startX, centerY);
  ctx.fillText('R', startX + sMetrics.width + letterGap, centerY);

  const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;

  const edgePoints = [];
  const fillPoints = [];
  let minX = sampleW;
  let maxX = 0;
  let minY = sampleH;
  let maxY = 0;

  // Fine-step mathematical sampling across glyph alpha mask
  for (let y = 2; y < sampleH - 2; y += 2) {
    for (let x = 2; x < sampleW - 2; x += 2) {
      const a = imgData[(y * sampleW + x) * 4 + 3];
      if (a > 105) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const leftA = imgData[(y * sampleW + (x - 2)) * 4 + 3];
        const rightA = imgData[(y * sampleW + (x + 2)) * 4 + 3];
        const topA = imgData[((y - 2) * sampleW + x) * 4 + 3];
        const botA = imgData[((y + 2) * sampleW + x) * 4 + 3];

        if (leftA < 75 || rightA < 75 || topA < 75 || botA < 75) {
          edgePoints.push([x, y]);
        } else {
          fillPoints.push([x, y]);
        }
      }
    }
  }

  if (edgePoints.length === 0 && fillPoints.length === 0) return null;

  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(edgePoints);
  shuffle(fillPoints);

  const glyphW = Math.max(1, maxX - minX);
  const glyphCenterX = (minX + maxX) / 2;
  const glyphCenterY = (minY + maxY) / 2;

  // Responsive target width for mobile, tablet, and desktop
  let targetDisplayW;
  if (viewWidth < 640) {
    targetDisplayW = viewWidth * 0.7;
  } else if (viewWidth < 1024) {
    targetDisplayW = viewWidth * 0.52;
  } else {
    targetDisplayW = Math.min(viewWidth * 0.38, 540);
  }
  const scale = targetDisplayW / glyphW;

  // Scale particle budget cleanly for mobile vs desktop GPU smoothness
  const isCompact = viewWidth < 640;
  const totalParticles = isCompact ? 6200 : 10500;
  const edgeTargetCount = Math.floor(totalParticles * 0.36);
  const fillTargetCount = Math.floor(totalParticles * 0.51);
  const dispersionCount = totalParticles - edgeTargetCount - fillTargetCount;

  // Identify left & right outer edge pools for natural side dispersion
  const leftSidePool = [];
  const rightSidePool = [];
  const midX = glyphCenterX;
  for (let i = 0; i < edgePoints.length; i++) {
    const pt = edgePoints[i];
    if (pt[0] < midX - glyphW * 0.14) leftSidePool.push(pt);
    else if (pt[0] > midX + glyphW * 0.14) rightSidePool.push(pt);
  }

  const starts = new Float32Array(totalParticles * 2);
  const controls = new Float32Array(totalParticles * 2);
  const targets = new Float32Array(totalParticles * 2);
  const meta = new Float32Array(totalParticles * 4);

  const halfW = viewWidth / 2;
  const halfH = viewHeight / 2;
  const margin = Math.max(48, Math.min(viewWidth, viewHeight) * 0.1);

  const assignParticle = (idx, sampleX, sampleY, isDispersion, sideDir = 0) => {
    // 1. Target coordinate in centered screen pixels
    let tx = (sampleX - glyphCenterX) * scale;
    let ty = (sampleY - glyphCenterY) * scale;

    if (isDispersion) {
      // Subtle dispersion concentrated toward left and right sides of S & R
      const outward = Math.pow(rng(), 2.0) * (isCompact ? 46 : 82) + 4;
      const dir = sideDir !== 0 ? sideDir : tx < 0 ? -1 : 1;
      tx += dir * outward;
      ty += (rng() - 0.5) * (isCompact ? 24 : 38);
    } else {
      const jitter = isCompact ? 0.55 : 0.75;
      tx += (rng() - 0.5) * jitter;
      ty += (rng() - 0.5) * jitter;
    }

    // 2. Spawn coordinate across all four screen edges
    const edge = idx % 4;
    let sx = 0;
    let sy = 0;
    const spreadDepth = -10 + rng() * (isCompact ? 45 : 70);

    if (edge === 0) {
      // Top edge
      sx = (rng() * 2 - 1) * (halfW + 16);
      sy = -halfH - spreadDepth;
    } else if (edge === 1) {
      // Right edge
      sx = halfW + spreadDepth;
      sy = (rng() * 2 - 1) * (halfH + 16);
    } else if (edge === 2) {
      // Bottom edge
      sx = (rng() * 2 - 1) * (halfW + 16);
      sy = halfH + spreadDepth;
    } else {
      // Left edge
      sx = -halfW - spreadDepth;
      sy = (rng() * 2 - 1) * (halfH + 16);
    }

    // 3. Curved control waypoint for flowing streams & gentle swirl
    const midPx = (sx + tx) * 0.5;
    const midPy = (sy + ty) * 0.5;
    const dx = tx - sx;
    const dy = ty - sy;
    const len = Math.hypot(dx, dy) || 1;
    const perpX = -dy / len;
    const perpY = dx / len;
    const swirlSign = rng() > 0.5 ? 1 : -1;
    const curveAmp = (0.14 + rng() * 0.24) * len * swirlSign;

    controls[idx * 2] = midPx + perpX * curveAmp;
    controls[idx * 2 + 1] = midPy + perpY * curveAmp;

    starts[idx * 2] = sx;
    starts[idx * 2 + 1] = sy;
    targets[idx * 2] = tx;
    targets[idx * 2 + 1] = ty;

    // 4. Metadata: stagger, dot size, target opacity, dispersion flag
    const delay = (rng() - 0.35) * 0.32;
    const baseSize = isDispersion
      ? (isCompact ? 0.9 : 1.05) + rng() * 1.15
      : (isCompact ? 1.1 : 1.25) + rng() * 1.45;
    const alpha = isDispersion ? 0.22 + rng() * 0.38 : 0.72 + rng() * 0.26;

    meta[idx * 4] = delay;
    meta[idx * 4 + 1] = baseSize;
    meta[idx * 4 + 2] = alpha;
    meta[idx * 4 + 3] = isDispersion ? 1.0 : 0.0;
  };

  let cursor = 0;

  for (let i = 0; i < edgeTargetCount; i++) {
    const pt = edgePoints[i % edgePoints.length];
    assignParticle(cursor++, pt[0], pt[1], false);
  }

  const fillPool = fillPoints.length > 0 ? fillPoints : edgePoints;
  for (let i = 0; i < fillTargetCount; i++) {
    const pt = fillPool[i % fillPool.length];
    assignParticle(cursor++, pt[0], pt[1], false);
  }

  for (let i = 0; i < dispersionCount; i++) {
    const useLeft = i % 2 === 0;
    const pool = useLeft
      ? leftSidePool.length > 0
        ? leftSidePool
        : edgePoints
      : rightSidePool.length > 0
      ? rightSidePool
      : edgePoints;
    const pt = pool[Math.floor(rng() * pool.length)];
    assignParticle(cursor++, pt[0], pt[1], true, useLeft ? -1 : 1);
  }

  return { totalParticles, starts, controls, targets, meta };
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute vec2 aStart;
  attribute vec2 aControl;
  attribute vec2 aTarget;
  attribute vec4 aMeta;

  varying float vAlpha;

  void main() {
    float delay = aMeta.x;
    float baseSize = aMeta.y;
    float targetAlpha = aMeta.z;
    float isDispersion = aMeta.w;

    // 0.0s -> 2.75s normalized travel (with per-particle stagger)
    float rawP = clamp((uTime - max(0.0, delay)) / (2.68 - delay * 0.35), 0.0, 1.0);

    // Fluid immediate entrance + smooth settling onto SR letterforms
    float easeOut = 1.0 - pow(1.0 - rawP, 3.0);
    float easeInOut = rawP < 0.5
      ? 4.0 * rawP * rawP * rawP
      : 1.0 - pow(-2.0 * rawP + 2.0, 3.0) * 0.5;
    float p = mix(easeOut, easeInOut, 0.35);

    // Quadratic Bezier stream path from edge -> curved stream -> SR target
    vec2 ab = mix(aStart, aControl, p);
    vec2 bc = mix(aControl, aTarget, p);
    vec2 pos = mix(ab, bc, p);

    // Subtle organic swirl during Stage 2 convergence (peaks around 1.2s, decays to 0)
    float swirlEnv = sin(rawP * 3.14159265) * (1.0 - smoothstep(0.55, 0.96, rawP));
    float angle = swirlEnv * (0.45 + delay * 0.9);
    float s = sin(angle);
    float c = cos(angle);
    pos = vec2(pos.x * c - pos.y * s, pos.x * s + pos.y * c);

    // Gentle residual breathing only for settled side-dispersion dust in Stage 4
    if (isDispersion > 0.5 && rawP >= 0.95) {
      float settle = smoothstep(0.95, 1.0, rawP);
      pos.x += sin(uTime * 1.6 + aTarget.y * 0.05) * 0.8 * settle;
      pos.y += cos(uTime * 1.4 + aTarget.x * 0.05) * 0.6 * settle;
    }

    // Smooth fade-in from completely white screen during Stage 1 entrance
    float fadeIn = smoothstep(0.0, 0.28, uTime - max(0.0, delay) * 0.5);
    vAlpha = targetAlpha * fadeIn;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos.x, -pos.y, 0.0, 1.0);
    gl_PointSize = baseSize * uPixelRatio;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;
    float edgeSoftness = 1.0 - smoothstep(0.32, 0.5, dist);
    gl_FragColor = vec4(0.0, 0.0, 0.0, vAlpha * edgeSoftness);
  }
`;

export default function ParticleIntroSR({ onComplete }) {
  const containerRef = useRef(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let animFrameId = 0;
    let renderer = null;
    let geometry = null;
    let material = null;
    let fallbackCanvas = null;
    let removeResize = null;

    const finishIntro = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onCompleteRef.current?.();
    };

    const safetyTimer = setTimeout(finishIntro, 5200);

    const startAnimation = async () => {
      // Ensure Cormorant Garamond serif font is loaded before sampling
      if (document.fonts && document.fonts.load) {
        try {
          await Promise.race([
            document.fonts.load('700 310px "Cormorant Garamond"'),
            new Promise((resolve) => setTimeout(resolve, 650)),
          ]);
        } catch {
          // Proceed with serif fallback if offline
        }
      }
      if (cancelled) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const sampled = sampleSRGlyphs(width, height);
      if (!sampled) {
        finishIntro();
        return;
      }

      const { totalParticles, starts, controls, targets, meta } = sampled;

      // Try GPU-accelerated Three.js WebGL rendering first
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height);
        renderer.setClearColor(0xffffff, 1);
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xffffff);

        const camera = new THREE.OrthographicCamera(
          -width / 2,
          width / 2,
          height / 2,
          -height / 2,
          -10,
          10
        );

        geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(totalParticles * 3);
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aStart', new THREE.BufferAttribute(starts, 2));
        geometry.setAttribute('aControl', new THREE.BufferAttribute(controls, 2));
        geometry.setAttribute('aTarget', new THREE.BufferAttribute(targets, 2));
        geometry.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

        material = new THREE.ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: dpr },
          },
          transparent: true,
          depthTest: false,
          depthWrite: false,
        });

        const points = new THREE.Points(geometry, material);
        points.frustumCulled = false;
        scene.add(points);

        const handleResize = () => {
          if (!container || !renderer) return;
          const w = container.clientWidth || window.innerWidth;
          const h = container.clientHeight || window.innerHeight;
          const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
          camera.left = -w / 2;
          camera.right = w / 2;
          camera.top = h / 2;
          camera.bottom = -h / 2;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(nextDpr);
          renderer.setSize(w, h);
          material.uniforms.uPixelRatio.value = nextDpr;
        };
        window.addEventListener('resize', handleResize);
        removeResize = () => window.removeEventListener('resize', handleResize);

        const startTime = performance.now();
        const renderLoop = (now) => {
          if (cancelled) return;
          const elapsed = (now - startTime) / 1000;
          material.uniforms.uTime.value = elapsed;
          renderer.render(scene, camera);

          if (elapsed >= FADE_START_SEC && !completedRef.current) {
            setFadingOut(true);
          }

          if (elapsed >= TOTAL_DURATION_SEC) {
            finishIntro();
            return;
          }
          animFrameId = requestAnimationFrame(renderLoop);
        };
        animFrameId = requestAnimationFrame(renderLoop);
      } catch {
        // Clean Canvas 2D fallback if WebGL context is unavailable
        if (renderer) {
          renderer.dispose();
          renderer = null;
        }
        fallbackCanvas = document.createElement('canvas');
        fallbackCanvas.width = Math.floor(width * dpr);
        fallbackCanvas.height = Math.floor(height * dpr);
        fallbackCanvas.style.width = '100%';
        fallbackCanvas.style.height = '100%';
        container.appendChild(fallbackCanvas);

        const ctx = fallbackCanvas.getContext('2d');
        if (!ctx) {
          finishIntro();
          return;
        }

        const startTime = performance.now();
        const render2D = (now) => {
          if (cancelled) return;
          const elapsed = (now - startTime) / 1000;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);

          const cx = width / 2;
          const cy = height / 2;

          for (let i = 0; i < totalParticles; i++) {
            const delay = meta[i * 4];
            const size = meta[i * 4 + 1];
            const alpha = meta[i * 4 + 2];
            const denom = 2.68 - delay * 0.35;
            const rawP = Math.max(0, Math.min(1, (elapsed - Math.max(0, delay)) / denom));
            const easeOut = 1 - Math.pow(1 - rawP, 3);
            const easeInOut =
              rawP < 0.5
                ? 4 * rawP * rawP * rawP
                : 1 - Math.pow(-2 * rawP + 2, 3) * 0.5;
            const p = easeOut * 0.65 + easeInOut * 0.35;

            const sx = starts[i * 2];
            const sy = starts[i * 2 + 1];
            const ctrlX = controls[i * 2];
            const ctrlY = controls[i * 2 + 1];
            const tx = targets[i * 2];
            const ty = targets[i * 2 + 1];

            const inv = 1 - p;
            const px = inv * inv * sx + 2 * inv * p * ctrlX + p * p * tx;
            const py = inv * inv * sy + 2 * inv * p * ctrlY + p * p * ty;

            const fadeIn = Math.max(0, Math.min(1, (elapsed - Math.max(0, delay) * 0.5) / 0.28));
            ctx.fillStyle = `rgba(0,0,0,${(alpha * fadeIn).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(cx + px, cy + py, size * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }

          if (elapsed >= FADE_START_SEC && !completedRef.current) {
            setFadingOut(true);
          }

          if (elapsed >= TOTAL_DURATION_SEC) {
            finishIntro();
            return;
          }
          animFrameId = requestAnimationFrame(render2D);
        };
        animFrameId = requestAnimationFrame(render2D);
      }
    };

    startAnimation();

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      cancelAnimationFrame(animFrameId);
      if (removeResize) removeResize();
      if (geometry) geometry.dispose();
      if (material) material.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
      if (fallbackCanvas && fallbackCanvas.parentNode === container) {
        container.removeChild(fallbackCanvas);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 bg-[#FFFFFF] transition-opacity duration-500 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
