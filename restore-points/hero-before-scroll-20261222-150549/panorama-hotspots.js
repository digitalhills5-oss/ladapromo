// Object locations, labels and illustrations from the public LADA Azimut showroom:
// https://showroom-l-pro.ldxcvz.ru/azimut?mode=interior
(() => {
  const points = [
    { image: 'multimedia', position: [4791, -1317, -562], title: 'Мультимедиа LADA EasyGo', description: 'Встроенный интернет, навигация, голосовой помощник на базе ИИ от Сбера, музыка, подкасты, аудиокниги' },
    { image: 'seats', position: [2532, -3596, -2378], title: 'Отделка сидений натуральной кожей с перфорацией' },
    { image: 'roof', position: [-4527, 2034, 605], title: 'Большая панорамная крыша с электроприводом' },
    { image: 'armrests', position: [-4453, -2274, -9], title: 'Подлокотники первого и второго рядов' },
    { image: 'connect', position: [4239, -2410, 1105], title: 'Телематические сервисы LADA Connect', description: 'Прогрев и охлаждение, управление замками дверей, отслеживание автомобиля и его состояния' },
    { image: 'power-seats', position: [2645, -2904, -3094], title: 'Электропривод передних сидений', description: 'В 6 направлениях для водительского сидения и в 4-х — для пассажирского' },
    { image: 'charger', position: [3813, -3222, -273], title: 'Беспроводная зарядка для смартфона' },
    { image: 'climate', position: [4217, -2669, -299], title: 'Двухзонный климат-контроль', description: 'Обогрев всех сидений, ветрового стекла, боковых передних стекол, руля, форсунок стеклоомывателя' },
    { image: 'tailgate', position: [3472, -1974, 3009], title: 'Электропривод двери багажника с настройкой открывания по высоте' },
    { image: 'drive-modes', position: [3035, -3965, -257], title: 'Система выбора режимов движения:', description: 'Динамичный, экономичный, комфортный, снег, песок, помощь при спуске' },
    { image: 'airbags', position: [4143, -1740, 2193], title: '6 подушек безопасности' },
    { image: 'heated-seats', position: [-3195, -3658, 1188], title: 'Подогревы всех сидений' },
    { image: 'mirror-usb', position: [4955, 667, 0], title: 'USB в зеркале заднего вида' },
    { image: 'rear-comfort', position: [-4572, -904, -1810], title: 'Комфорт для пассажиров второго ряда', description: 'Пространство для ног одно из лучших в классе, подогрев сидений, подлокотник и USB разъем' },
    { image: 'headliner', position: [4792, 1168, -822], title: 'Отделка потолка черного цвета' },
    { image: 'heated-windows', position: [3305, -610, 3702], title: 'Подогрев боковых стекол' }
  ];

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function project(position, camera, width, height) {
    // The showroom looks along +X. The viewer's panoramic image faces +Z.
    const [x, y, z] = position;
    const direction = [-z, y, x];
    const depth = dot(direction, camera.forward);
    if (depth <= 0) return null;

    const screenX = width * (0.5 + dot(direction, camera.right) / (2 * depth * camera.scaleX));
    const screenY = height * (0.5 - dot(direction, camera.up) / (2 * depth * camera.scaleY));
    const margin = 22;
    if (screenX < margin || screenX > width - margin || screenY < margin || screenY > height - margin) {
      return null;
    }
    return { x: screenX, y: screenY };
  }

  window.mountViewerHotspots = (root, points, imageBase) => {
    const layer = document.createElement('div');
    layer.className = 'panorama-hotspots';
    const popup = document.createElement('div');
    popup.className = 'panorama-popup';
    popup.id = root.id + '-details';
    popup.setAttribute('role', 'region');
    popup.setAttribute('aria-labelledby', root.id + '-details-title');
    popup.setAttribute('aria-hidden', 'true');
    popup.inert = true;
    popup.innerHTML = `
      <img alt="">
      <button class="panorama-popup-close" type="button" aria-label="Закрыть">×</button>
      <div class="panorama-popup-body">
        <h3 class="panorama-popup-title" id="${root.id}-details-title"></h3>
        <p class="panorama-popup-description"></p>
      </div>
    `;
    const image = popup.querySelector('img');
    const title = popup.querySelector('h3');
    const description = popup.querySelector('p');
    const closeButton = popup.querySelector('button');
    let active = null;

    const markers = points.map((point) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'panorama-point';
      button.setAttribute('aria-label', point.title);
      button.setAttribute('aria-controls', popup.id);
      button.setAttribute('aria-expanded', 'false');
      button.hidden = true;
      const marker = { point, button, screen: null };
      button.addEventListener('click', (event) => {
        if (active === marker) close();
        else open(marker, event.detail === 0);
      });
      layer.appendChild(button);
      return marker;
    });

    layer.appendChild(popup);
    root.appendChild(layer);

    function placePopup() {
      if (!active?.screen) return;
      const { x, y } = active.screen;
      const width = root.clientWidth;
      const height = root.clientHeight;
      const popupWidth = popup.offsetWidth;
      const popupHeight = popup.offsetHeight;
      const edge = 12;
      const gap = 30;
      const safeRight = width > 760 ? 72 : 60;
      let left = x + gap;
      if (left + popupWidth > width - safeRight) left = x - gap - popupWidth;

      let top = y - popupHeight / 2;
      if (left < edge || left + popupWidth > width - safeRight) {
        left = x - popupWidth / 2;
        top = y + gap;
        if (top + popupHeight > height - edge) top = y - gap - popupHeight;
      }

      left = clamp(left, edge, Math.max(edge, width - popupWidth - safeRight));
      top = clamp(top, edge, Math.max(edge, height - popupHeight - edge));
      popup.style.left = `${left}px`;
      popup.style.top = `${top}px`;
      popup.style.transformOrigin = `${clamp(x - left, 0, popupWidth)}px ${clamp(y - top, 0, popupHeight)}px`;
    }

    function close(returnFocus = false) {
      if (!active) return;
      const marker = active;
      marker.button.setAttribute('aria-expanded', 'false');
      if ((returnFocus || popup.contains(document.activeElement)) && !marker.button.hidden) {
        marker.button.focus({ preventScroll: true });
      }
      popup.classList.remove('is-open');
      popup.setAttribute('aria-hidden', 'true');
      popup.inert = true;
      active = null;
    }

    function open(marker, keyboard) {
      if (!marker.screen) return;
      if (active) close();
      active = marker;
      const point = marker.point;
      image.src = `${imageBase}/${point.image}.webp`;
      image.alt = point.title;
      title.textContent = point.title;
      description.textContent = point.description || '';
      description.hidden = !point.description;
      marker.button.setAttribute('aria-expanded', 'true');
      popup.inert = false;
      popup.setAttribute('aria-hidden', 'false');
      placePopup();
      popup.classList.add('is-open');
      if (keyboard) closeButton.focus({ preventScroll: true });
    }

    closeButton.addEventListener('click', () => close(true));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && active) {
        close(true);
        event.preventDefault();
      }
    });

    function update(projectPoint) {
      for (const marker of markers) {
        marker.screen = projectPoint(marker.point);
        marker.button.hidden = !marker.screen;
        if (marker.screen) {
          marker.button.style.transform = `translate3d(${marker.screen.x - 22}px, ${marker.screen.y - 22}px, 0)`;
        }
      }
      if (active && !active.screen) close();
      else if (active) placePopup();
    }

    function hide() {
      close();
      markers.forEach((marker) => { marker.button.hidden = true; });
    }

    return { update, close, hide };
  };

  window.mountPanoramaHotspots = (root) => {
    const hotspots = window.mountViewerHotspots(root, points, "assets/interior-hotspots");
    function update(view) {
      const width = root.clientWidth;
      const height = root.clientHeight;
      const sinYaw = Math.sin(view.yaw);
      const cosYaw = Math.cos(view.yaw);
      const sinPitch = Math.sin(view.pitch);
      const cosPitch = Math.cos(view.pitch);
      const scaleY = Math.tan(view.fov / 2);
      const camera = {
        forward: [sinYaw * cosPitch, sinPitch, cosYaw * cosPitch],
        right: [cosYaw, 0, -sinYaw],
        up: [-sinYaw * sinPitch, cosPitch, -cosYaw * sinPitch],
        scaleX: scaleY * width / height,
        scaleY
      };

      hotspots.update(point => project(point.position, camera, width, height));
    }
    return { ...hotspots, update };
  };
})();
