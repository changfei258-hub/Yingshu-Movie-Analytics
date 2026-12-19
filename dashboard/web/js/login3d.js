/* 登录页的 3D 场景：十二年票房「年轮」
   12 根柱子围成一圈，柱子高度 = 当年总票房，从 2015 排到 2026，缓慢自转。
   之所以放在登录页而不是分析图里：310px 高的面板塞 3D 柱/3D 散点都读不出数（试过，已回退），
   而这里没有"读精确数值"的要求，3D 只负责第一眼的冲击力和"十二年"这个量的印象。
   任何一步失败（没 WebGL、three 没加载）都直接静默退出，页面保持原样。 */
(function () {
  var host = document.getElementById("stage3d");
  if (!host || typeof THREE === "undefined") return;

  var BOX = [469.6, 455.6, 559.3, 609.8, 639.0, 198.9, 472.6, 300.7, 548.1, 425.0, 516.9, 312.4];
  var YEARS = ["2015", "2016", "2017", "2018", "2019", "2020",
               "2021", "2022", "2023", "2024", "2025", "2026"];

  var W, H, renderer, scene, camera, ring, t = 0;
  var mx = 0, my = 0;

  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 7.4, 19);
  camera.lookAt(0, 1.4, 0);

  scene.add(new THREE.AmbientLight(0x8fc4ff, 0.85));
  var key = new THREE.DirectionalLight(0x9fe8ff, 1.5);
  key.position.set(6, 12, 8);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0xff5fa2, 0.55);
  rim.position.set(-8, 4, -6);
  scene.add(rim);

  ring = new THREE.Group();
  scene.add(ring);

  var R = 4.6, N = BOX.length, MAX = 639.0;
  var geo = new THREE.BoxGeometry(0.46, 1, 0.46);

  BOX.forEach(function (v, i) {
    var h = 0.35 + (v / MAX) * 4.6;
    // 颜色从青往粉走一圈，2020 那根（谷底）单独压成暗红，一眼能认出来
    var c = new THREE.Color().setHSL(0.52 + i * 0.008, 0.72, 0.5);
    if (YEARS[i] === "2020") c = new THREE.Color(0xff4d6d);

    var mat = new THREE.MeshStandardMaterial({
      color: c, emissive: c, emissiveIntensity: 0.38,
      metalness: 0.35, roughness: 0.35, transparent: true, opacity: 0.94,
    });
    var m = new THREE.Mesh(geo, mat);
    var a = (i / N) * Math.PI * 2;
    m.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R);
    m.scale.y = h;
    ring.add(m);
  });

  // 地面光圈：两圈极细的线，给柱子一个"落点"，不然悬空
  [[R + 0.9, 0x1f6bd8, 0.5], [R - 0.9, 0x24d3ff, 0.28]].forEach(function (o) {
    var g = new THREE.RingGeometry(o[0] - 0.02, o[0] + 0.02, 128);
    var mat = new THREE.MeshBasicMaterial({
      color: o[1], transparent: true, opacity: o[2], side: THREE.DoubleSide,
    });
    var mesh = new THREE.Mesh(g, mat);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
  });

  // 中心一小团光，撑住画面重心
  var halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.5 })
  );
  halo.position.y = 0.9;
  scene.add(halo);

  function fit() {
    W = host.clientWidth;
    H = host.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  fit();
  window.addEventListener("resize", fit);

  // 鼠标视差：只挪一点，不抢镜
  window.addEventListener("mousemove", function (e) {
    mx = (e.clientX / window.innerWidth - 0.5);
    my = (e.clientY / window.innerHeight - 0.5);
  });

  var raf = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    t += 0.0032;
    ring.rotation.y = t;
    camera.position.x = mx * 1.6;
    camera.position.y = 7.4 - my * 1.1;
    camera.lookAt(0, 1.4, 0);
    renderer.render(scene, camera);
  }
  loop();

  // 页面切走时停掉，别在后台空转
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else {
      cancelAnimationFrame(raf);
      loop();
    }
  });
})();
