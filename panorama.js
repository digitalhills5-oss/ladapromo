// Spherical interior viewer for the public LADA Azimut showroom panorama.
// Source: https://showroom-l-pro.ldxcvz.ru/assets/img/light-q55.3ab5d45b.webp
(() => {
  const radians = Math.PI / 180;
  const fullTurn = Math.PI * 2;
  const minFov = 34 * radians;
  const maxFov = 78 * radians;
  const defaultView = { yaw: 0, pitch: -12 * radians, fov: 60 * radians };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const vertexSource = `
    attribute vec2 aPosition;
    varying vec2 vPosition;
    void main() {
      vPosition = aPosition;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;
  const fragmentSource = `
    precision highp float;
    varying vec2 vPosition;
    uniform sampler2D uPanorama;
    uniform vec2 uScale;
    uniform vec2 uAngles;
    const float PI = 3.141592653589793;

    void main() {
      float yaw = uAngles.x;
      float pitch = uAngles.y;
      vec3 forward = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
      vec3 right = vec3(cos(yaw), 0.0, -sin(yaw));
      vec3 up = cross(forward, right);
      vec3 ray = normalize(forward + vPosition.x * uScale.x * right
                                   + vPosition.y * uScale.y * up);
      vec2 uv = vec2(fract(0.5 + atan(ray.x, ray.z) / (2.0 * PI)),
                     0.5 - asin(clamp(ray.y, -1.0, 1.0)) / PI);
      gl_FragColor = texture2D(uPanorama, uv);
    }
  `;

  let texturePromise;
  function loadPanorama() {
    if (!texturePromise) {
      texturePromise = (async () => {
        let source = 'assets/azimut-interior-panorama-mobile.webp';
        // Local file origins cannot upload a neighbouring image to WebGL.
        // Load the same bytes as a data URL for those previews.
        if (location.protocol === 'file:') {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'assets/azimut-interior-panorama-data.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
          });
          source = window.azimutInteriorTexture;
        }
        const image = new Image();
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = source;
        });
        return image;
      })();
    }
    return texturePromise;
  }

  function createRenderer(canvas, image) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL is unavailable');

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      return shader;
    }

    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    const positions = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positions);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    let textureImage = image;
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (image.width > maxTextureSize || image.height > maxTextureSize) {
      const scaled = document.createElement('canvas');
      const ratio = maxTextureSize / Math.max(image.width, image.height);
      scaled.width = Math.floor(image.width * ratio);
      scaled.height = Math.floor(image.height * ratio);
      scaled.getContext('2d').drawImage(image, 0, 0, scaled.width, scaled.height);
      textureImage = scaled;
    }

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureImage);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not upload the panorama texture');

    gl.uniform1i(gl.getUniformLocation(program, 'uPanorama'), 0);
    const scaleUniform = gl.getUniformLocation(program, 'uScale');
    const angleUniform = gl.getUniformLocation(program, 'uAngles');
    const maxBufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);

    return (view) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height || gl.isContextLost()) return;

      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, maxBufferSize / Math.max(width, height));
      const renderWidth = Math.max(1, Math.round(width * pixelRatio));
      const renderHeight = Math.max(1, Math.round(height * pixelRatio));
      if (canvas.width !== renderWidth || canvas.height !== renderHeight) {
        canvas.width = renderWidth;
        canvas.height = renderHeight;
      }

      const verticalScale = Math.tan(view.fov / 2);
      gl.viewport(0, 0, renderWidth, renderHeight);
      gl.uniform2f(scaleUniform, verticalScale * width / height, verticalScale);
      gl.uniform2f(angleUniform, view.yaw, view.pitch);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  function mountViewer(root) {
    const canvas = root.querySelector('.panorama-canvas');
    const status = root.querySelector('.panorama-status');
    const toolbar = root.querySelector('.panorama-toolbar');
    const zoomOut = root.querySelector('[data-pano-action="zoom-out"]');
    const zoomIn = root.querySelector('[data-pano-action="zoom-in"]');
    const view = { ...defaultView };
    const hotspots = root.hasAttribute('data-panorama-hotspots') ? window.mountPanoramaHotspots(root) : null;
    let render;
    let frame = 0;
    let pointer = null;

    function scheduleRender() {
      if (!render || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (render) {
          render(view);
          hotspots?.update(view);
        }
      });
    }

    function changeView(yaw, pitch, fov = view.fov) {
      view.yaw = yaw % fullTurn;
      view.pitch = clamp(pitch, -89 * radians, 89 * radians);
      view.fov = clamp(fov, minFov, maxFov);
      zoomOut.disabled = view.fov === maxFov;
      zoomIn.disabled = view.fov === minFov;
      scheduleRender();
    }

    function showFallback() {
      render = null;
      root.classList.remove('is-ready');
      toolbar.hidden = true;
      canvas.tabIndex = -1;
      hotspots?.hide();
      status.textContent = 'Круговой обзор недоступен на этом устройстве';
      status.hidden = false;
    }

    async function initialize() {
      try {
        const image = await loadPanorama();
        render = createRenderer(canvas, image);
        render(view);
        hotspots?.update(view);
        root.classList.add('is-ready');
        canvas.tabIndex = 0;
        status.hidden = true;
        toolbar.hidden = false;
        changeView(view.yaw, view.pitch);
      } catch (error) {
        console.warn('Azimut panorama:', error);
        showFallback();
      }
    }

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      showFallback();
    });
    canvas.addEventListener('webglcontextrestored', initialize);
    canvas.addEventListener('pointerdown', (event) => {
      if (!render || !event.isPrimary || event.button !== 0) return;
      hotspots?.close();
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      const deltaX = event.clientX - pointer.x;
      const deltaY = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const sensitivity = 2 * Math.tan(view.fov / 2) / Math.max(1, canvas.clientHeight);
      changeView(view.yaw - deltaX * sensitivity, view.pitch + deltaY * sensitivity);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
      canvas.addEventListener(type, (event) => {
        if (pointer?.id === event.pointerId) pointer = null;
      });
    });

    function handleAction(action) {
      if (action === 'zoom-in') changeView(view.yaw, view.pitch, view.fov - 8 * radians);
      if (action === 'zoom-out') changeView(view.yaw, view.pitch, view.fov + 8 * radians);
      if (action === 'reset') changeView(defaultView.yaw, defaultView.pitch, defaultView.fov);
    }
    toolbar.addEventListener('click', (event) => {
      const action = event.target.closest('[data-pano-action]');
      if (action) handleAction(action.dataset.panoAction);
    });
    canvas.addEventListener('keydown', (event) => {
      if (!render) return;
      const step = 10 * radians;
      switch (event.key) {
        case 'ArrowLeft': changeView(view.yaw - step, view.pitch); break;
        case 'ArrowRight': changeView(view.yaw + step, view.pitch); break;
        case 'ArrowUp': changeView(view.yaw, view.pitch + step); break;
        case 'ArrowDown': changeView(view.yaw, view.pitch - step); break;
        case '+':
        case '=': handleAction('zoom-in'); break;
        case '-': handleAction('zoom-out'); break;
        case 'Home': handleAction('reset'); break;
        default: return;
      }
      event.preventDefault();
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(scheduleRender).observe(canvas);
    } else {
      window.addEventListener('resize', scheduleRender);
    }
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          initialize();
        }
      }, { rootMargin: '180px' });
      observer.observe(root);
    } else {
      initialize();
    }
  }

  document.querySelectorAll('.panorama-viewer').forEach(mountViewer);
})();
