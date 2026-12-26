import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

function mat(color, metalness = 0.6, roughness = 0.35, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity });
}

function addPart(group, geo, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

// 🔫 建立 4 款完全細節化的第一人稱槍枝模型
export function createWeaponModel(weaponId) {
  const g = new THREE.Group();
  const darkMetal = mat(0x1f242e, 0.85, 0.28);
  const midMetal = mat(0x374151, 0.72, 0.38);
  const polymer = mat(0x11151d, 0.2, 0.75);
  const wood = mat(0x7c4322, 0.1, 0.65);
  const gripMat = mat(0x191d24, 0.15, 0.85);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.35 });

  let mag = null;
  let muzzlePos = new THREE.Vector3(0, 0.03, -0.78);

  if (weaponId === 'm4a1') {
    const accent = mat(0x00ffff, 0.5, 0.3, 0x00ffff, 0.7);
    // 上下機匣
    addPart(g, new THREE.BoxGeometry(0.068, 0.088, 0.34), darkMetal, 0, 0, -0.08);
    addPart(g, new THREE.BoxGeometry(0.072, 0.03, 0.34), midMetal, 0, 0.048, -0.08);
    // 戰術護木與導軌
    addPart(g, new THREE.BoxGeometry(0.06, 0.066, 0.28), midMetal, 0, 0.012, -0.39);
    addPart(g, new THREE.BoxGeometry(0.032, 0.014, 0.56), darkMetal, 0, 0.066, -0.2);
    // 霓虹識別燈條
    addPart(g, new THREE.BoxGeometry(0.074, 0.008, 0.18), accent, 0, 0.015, -0.39);
    // 槍管與防火帽
    addPart(g, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 12), darkMetal, 0, 0.02, -0.62, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.018, 0.015, 0.06, 12), midMetal, 0, 0.02, -0.74, Math.PI / 2);
    // 全息紅點瞄準鏡
    addPart(g, new THREE.BoxGeometry(0.048, 0.016, 0.09), darkMetal, 0, 0.08, -0.05);
    addPart(g, new THREE.BoxGeometry(0.048, 0.046, 0.01), darkMetal, 0, 0.105, -0.09);
    addPart(g, new THREE.BoxGeometry(0.038, 0.036, 0.004), lensMat, 0, 0.105, -0.088);
    // 握把與槍托
    addPart(g, new THREE.BoxGeometry(0.042, 0.12, 0.06), gripMat, 0, -0.08, 0.03, 0.24);
    addPart(g, new THREE.CylinderGeometry(0.02, 0.02, 0.18, 10), darkMetal, 0, 0.01, 0.18, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.05, 0.11, 0.08), polymer, 0, -0.01, 0.27);
    // 可拆卸彈匣
    mag = addPart(g, new THREE.BoxGeometry(0.038, 0.16, 0.072), midMetal, 0, -0.1, -0.14, 0.16);
    muzzlePos.set(0, 0.02, -0.79);

  } else if (weaponId === 'ak47') {
    const accent = mat(0xff9f43, 0.4, 0.3, 0xff9f43, 0.65);
    // 鋼製機匣
    addPart(g, new THREE.BoxGeometry(0.072, 0.086, 0.36), darkMetal, 0, 0, -0.08);
    addPart(g, new THREE.BoxGeometry(0.066, 0.034, 0.32), midMetal, 0, 0.05, -0.08);
    // 木質護木與槍托
    addPart(g, new THREE.BoxGeometry(0.064, 0.068, 0.24), wood, 0, 0.005, -0.37);
    addPart(g, new THREE.BoxGeometry(0.05, 0.095, 0.24), wood, 0, -0.02, 0.2, -0.14);
    addPart(g, new THREE.BoxGeometry(0.076, 0.008, 0.14), accent, 0, 0.02, -0.1);
    // 長槍管與斜切制退器
    addPart(g, new THREE.CylinderGeometry(0.014, 0.014, 0.36, 12), darkMetal, 0, 0.018, -0.64, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.011, 0.011, 0.22, 10), midMetal, 0, 0.048, -0.56, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.02, 0.018, 0.05, 12), darkMetal, 0, 0.018, -0.82, Math.PI / 2);
    // 準星與握把
    addPart(g, new THREE.BoxGeometry(0.012, 0.05, 0.016), darkMetal, 0, 0.055, -0.76);
    addPart(g, new THREE.BoxGeometry(0.042, 0.12, 0.058), wood, 0, -0.08, 0.05, 0.28);
    // 經典弧形彈匣（兩段組裝）
    mag = new THREE.Group();
    addPart(mag, new THREE.BoxGeometry(0.04, 0.1, 0.075), darkMetal, 0, -0.07, -0.14, 0.18);
    addPart(mag, new THREE.BoxGeometry(0.04, 0.11, 0.072), darkMetal, 0, -0.15, -0.175, 0.42);
    g.add(mag);
    muzzlePos.set(0, 0.018, -0.86);

  } else if (weaponId === 'shotgun') {
    const accent = mat(0xff5252, 0.4, 0.3, 0xff5252, 0.65);
    // 寬大機匣
    addPart(g, new THREE.BoxGeometry(0.082, 0.095, 0.34), darkMetal, 0, 0, -0.06);
    addPart(g, new THREE.BoxGeometry(0.086, 0.01, 0.22), accent, 0, 0.032, -0.06);
    // 雙管結構（上主槍管 + 下彈倉管）
    addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.56, 14), darkMetal, 0, 0.026, -0.5, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.019, 0.019, 0.48, 12), midMetal, 0, -0.018, -0.46, Math.PI / 2);
    // 泵動護木
    addPart(g, new THREE.BoxGeometry(0.072, 0.062, 0.2), polymer, 0, -0.02, -0.42);
    // 握把與槍托
    addPart(g, new THREE.BoxGeometry(0.048, 0.12, 0.066), gripMat, 0, -0.08, 0.08, 0.32);
    addPart(g, new THREE.BoxGeometry(0.056, 0.1, 0.22), polymer, 0, -0.03, 0.24, -0.12);
    mag = addPart(g, new THREE.BoxGeometry(0.03, 0.03, 0.06), accent, 0, -0.04, -0.16);
    muzzlePos.set(0, 0.026, -0.8);

  } else if (weaponId === 'awp') {
    const bodyGreen = mat(0x2d4739, 0.3, 0.65);
    const accent = mat(0xa55eea, 0.4, 0.3, 0xa55eea, 0.7);
    // 狙擊槍身框架
    addPart(g, new THREE.BoxGeometry(0.066, 0.085, 0.48), bodyGreen, 0, 0, -0.12);
    addPart(g, new THREE.BoxGeometry(0.07, 0.01, 0.34), accent, 0, 0.02, -0.14);
    // 超長精密浮動槍管與制退器
    addPart(g, new THREE.CylinderGeometry(0.016, 0.02, 0.66, 14), darkMetal, 0, 0.022, -0.68, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.046, 0.036, 0.09), midMetal, 0, 0.022, -1.03);
    // 大型高倍瞄準鏡
    addPart(g, new THREE.BoxGeometry(0.026, 0.04, 0.03), darkMetal, 0, 0.062, -0.05);
    addPart(g, new THREE.BoxGeometry(0.026, 0.04, 0.03), darkMetal, 0, 0.062, -0.2);
    addPart(g, new THREE.CylinderGeometry(0.026, 0.026, 0.28, 16), darkMetal, 0, 0.095, -0.12, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.034, 0.028, 0.08, 16), midMetal, 0, 0.095, -0.28, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), lensMat, 0, 0.095, -0.32, Math.PI / 2);
    // 栓動拉機柄
    addPart(g, new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), midMetal, 0.045, 0.025, 0.0, 0, 0, Math.PI / 2);
    addPart(g, new THREE.SphereGeometry(0.014, 10, 10), darkMetal, 0.078, 0.025, 0.0);
    // 槍托與托腮板
    addPart(g, new THREE.BoxGeometry(0.052, 0.09, 0.26), bodyGreen, 0, -0.02, 0.24);
    addPart(g, new THREE.BoxGeometry(0.046, 0.032, 0.14), polymer, 0, 0.036, 0.22);
    // 彈匣
    mag = addPart(g, new THREE.BoxGeometry(0.038, 0.11, 0.08), darkMetal, 0, -0.08, -0.12);
    muzzlePos.set(0, 0.022, -1.08);
  }

  // 🔥 槍口火焰 (Muzzle Flash)
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.92 });
  const flash = new THREE.Group();
  flash.position.copy(muzzlePos);
  addPart(flash, new THREE.SphereGeometry(0.045, 8, 8), flashMat, 0, 0, 0);
  addPart(flash, new THREE.ConeGeometry(0.035, 0.18, 6), flashMat, 0, 0, -0.09, -Math.PI / 2);
  flash.visible = false;
  g.add(flash);

  // 將整把槍往右下角視角擺放
  g.position.set(0.28, -0.24, -0.44);
  return { group: g, mag, flash, baseMagY: mag ? mag.position.y : 0 };
}

// 🤖 建立細節化戰術裝甲角色模型（用於 AI 與連線玩家）
export function createCharacterModel(isEnemy = true) {
  const root = new THREE.Group();
  const teamColor = isEnemy ? 0xff2e63 : 0x00ffff;
  const armorMat = mat(isEnemy ? 0x2b1d2e : 0x162436, 0.65, 0.35);
  const darkMat = mat(0x11151d, 0.5, 0.5);
  const glowMat = mat(teamColor, 0.3, 0.2, teamColor, 1.1);

  // 腿部
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.78, 0);
  addPart(leftLeg, new THREE.BoxGeometry(0.22, 0.74, 0.22), darkMat, 0, -0.37, 0);
  addPart(leftLeg, new THREE.BoxGeometry(0.24, 0.14, 0.25), armorMat, 0, -0.22, 0.02);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.78, 0);
  addPart(rightLeg, new THREE.BoxGeometry(0.22, 0.74, 0.22), darkMat, 0, -0.37, 0);
  addPart(rightLeg, new THREE.BoxGeometry(0.24, 0.14, 0.25), armorMat, 0, -0.22, 0.02);
  root.add(rightLeg);

  // 軀幹與戰術背心
  const torso = new THREE.Group();
  torso.position.set(0, 1.12, 0);
  addPart(torso, new THREE.BoxGeometry(0.56, 0.66, 0.32), armorMat, 0, 0, 0);
  addPart(torso, new THREE.BoxGeometry(0.46, 0.4, 0.38), darkMat, 0, 0.04, 0.02);
  addPart(torso, new THREE.BoxGeometry(0.32, 0.06, 0.4), glowMat, 0, 0.14, 0);
  // 肩甲
  addPart(torso, new THREE.BoxGeometry(0.22, 0.2, 0.28), armorMat, -0.36, 0.22, 0);
  addPart(torso, new THREE.BoxGeometry(0.22, 0.2, 0.28), armorMat, 0.36, 0.22, 0);
  root.add(torso);

  // 頭盔與發光護目鏡
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  addPart(head, new THREE.BoxGeometry(0.36, 0.34, 0.36), armorMat, 0, 0, 0);
  addPart(head, new THREE.BoxGeometry(0.32, 0.11, 0.14), glowMat, 0, 0.02, -0.16);
  addPart(head, new THREE.BoxGeometry(0.4, 0.12, 0.4), darkMat, 0, 0.13, 0.01);
  root.add(head);

  // 持槍手臂 + 簡易步槍
  addPart(torso, new THREE.BoxGeometry(0.16, 0.48, 0.16), darkMat, 0.36, -0.02, -0.14, Math.PI / 3);
  addPart(torso, new THREE.BoxGeometry(0.16, 0.48, 0.16), darkMat, -0.26, -0.02, -0.2, Math.PI / 3, 0, -0.3);
  addPart(torso, new THREE.BoxGeometry(0.08, 0.1, 0.65), darkMat, 0.24, 0.08, -0.45);
  addPart(torso, new THREE.BoxGeometry(0.09, 0.02, 0.3), glowMat, 0.24, 0.13, -0.45);

  // 血條（頭頂浮動）
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, 2.08, 0);
  root.add(hpBg);

  const hpBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.07),
    new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff5252 : 0x00e676, side: THREE.DoubleSide })
  );
  hpBar.position.set(0, 2.08, 0.005);
  root.add(hpBar);

  return { root, leftLeg, rightLeg, head, torso, hpBar, hpBg };
}