const fileInput = document.getElementById('fileInput');
const modeSelect = document.getElementById('modeSelect');
const nameInput = document.getElementById('nameInput');
const roleInput = document.getElementById('roleInput');
const titleInput = document.getElementById('titleInput');
const canvas = document.getElementById('previewCanvas');
const ctx = canvas.getContext('2d');
const generateBtn = document.getElementById('generateBtn');
const downloadBtn = document.getElementById('downloadBtn');
const shareBtn = document.getElementById('shareBtn');

let currentImage = null;
let currentMode = 'frame';
let currentPngUrl = null;

function makeTitle(name, role) {
  const fallback = ['Builder of the Unexpected', 'Goa Glow Architect', 'Momentum Maker', 'Signal Sharper'];
  if (!name && !role) return fallback[0];
  if (role && name) return `${role} • ${name}`;
  if (role) return `${role}`;
  if (name) return `${name}`;
  return fallback[0];
}

function createDefaultImage() {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="900">
      <rect width="900" height="900" fill="#07111f"/>
      <circle cx="450" cy="360" r="190" fill="#f5b84c" opacity="0.9"/>
      <circle cx="450" cy="360" r="120" fill="#5fe1c2" opacity="0.6"/>
      <text x="450" y="680" font-size="44" text-anchor="middle" fill="#f8f9ff" font-family="Arial">Upload a photo to begin</text>
    </svg>
  `);
  return img;
}

function drawFrameMode(img) {
  const size = 900;
  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#0c1530');
  bg.addColorStop(0.5, '#122945');
  bg.addColorStop(1, '#0a111f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(245,184,76,0.16)';
  ctx.beginPath();
  ctx.arc(720, 210, 180, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(95,225,194,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 720);
  ctx.quadraticCurveTo(220, 620, 340, 680);
  ctx.quadraticCurveTo(480, 740, 620, 690);
  ctx.quadraticCurveTo(720, 660, 840, 710);
  ctx.stroke();

  const padding = 78;
  const inner = size - padding * 2;
  const photoW = inner * 0.78;
  const photoH = inner * 0.78;
  const photoX = (size - photoW) / 2;
  const photoY = (size - photoH) / 2 - 24;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX - 22, photoY - 22, photoW + 44, photoH + 44, 42);
  ctx.clip();
  ctx.drawImage(img, photoX, photoY, photoW, photoH);
  ctx.restore();

  ctx.save();
  ctx.lineWidth = 24;
  ctx.strokeStyle = '#f5b84c';
  ctx.beginPath();
  ctx.roundRect(photoX - 16, photoY - 16, photoW + 32, photoH + 32, 42);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(95,225,194,0.88)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(photoX - 8, photoY - 8, photoW + 16, photoH + 16, 36);
  ctx.stroke();
  ctx.restore();

  const badgeW = 420; const badgeH = 118; const badgeX = (size - badgeW) / 2; const badgeY = size - 172;
  const badge = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
  badge.addColorStop(0, 'rgba(245,184,76,0.24)');
  badge.addColorStop(1, 'rgba(95,225,194,0.2)');
  ctx.fillStyle = badge;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();

  ctx.fillStyle = '#f8f9ff';
  ctx.font = 'bold 54px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HH GOA 2026', size / 2, badgeY + 64);

  ctx.fillStyle = '#f5b84c';
  ctx.font = 'bold 24px Inter, sans-serif';
  ctx.fillText('#FrameInGoa', size / 2, badgeY + 94);
}

function drawBadgeMode(img) {
  const size = 900;
  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#0b1426');
  bg.addColorStop(1, '#26415d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(245,184,76,0.15)';
  ctx.beginPath();
  ctx.arc(220, 210, 140, 0, Math.PI * 2);
  ctx.fill();

  const cardX = 60; const cardY = 70; const cardW = size - 120; const cardH = size - 140;
  const card = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  card.addColorStop(0, 'rgba(255,255,255,0.16)');
  card.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = card;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,184,76,0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#f5b84c';
  ctx.font = 'bold 24px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HH GOA 2026', 110, 128);

  const photoW = 250; const photoH = 250; const photoX = 110; const photoY = 155;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 34);
  ctx.clip();
  ctx.drawImage(img, photoX, photoY, photoW, photoH);
  ctx.restore();

  ctx.fillStyle = '#f8f9ff';
  ctx.font = 'bold 50px Inter, sans-serif';
  ctx.fillText((nameInput.value || 'Builder Name').toUpperCase(), 400, 240);

  ctx.fillStyle = '#f5b84c';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.fillText((roleInput.value || 'Product Builder').toUpperCase(), 400, 295);

  const title = (titleInput.value || makeTitle(nameInput.value, roleInput.value)).toUpperCase();
  ctx.fillStyle = '#5fe1c2';
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText(title, 400, 345);

  ctx.fillStyle = 'rgba(248,249,255,0.82)';
  ctx.font = '22px Inter, sans-serif';
  ctx.fillText('BUILDERS OF THE NEXT WAVE', 400, 390);

  ctx.fillStyle = '#f5b84c';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.fillText('#FrameInGoa', 400, 436);
}

function drawScene() {
  const img = currentImage || createDefaultImage();
  if (img.complete) {
    if (currentMode === 'badge') drawBadgeMode(img); else drawFrameMode(img);
    currentPngUrl = canvas.toDataURL('image/png');
  } else {
    img.onload = () => {
      if (currentMode === 'badge') drawBadgeMode(img); else drawFrameMode(img);
      currentPngUrl = canvas.toDataURL('image/png');
    };
  }
}

function handleFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const image = new Image();
  image.onload = () => {
    currentImage = image;
    drawScene();
  };
  image.src = URL.createObjectURL(file);
}

function generate() {
  currentMode = modeSelect.value;
  drawScene();
}

function download() {
  if (!currentPngUrl) {
    generate();
    return;
  }
  const link = document.createElement('a');
  link.download = `hh-goa-${currentMode}.png`;
  link.href = currentPngUrl;
  link.click();
}

function share() {
  const caption = `Create your HH Goa 2026 frame or builder card and share your energy with #FrameInGoa`;
  const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`;
  window.open(shareUrl, '_blank', 'noopener,noreferrer');
}

fileInput.addEventListener('change', handleFileSelect);
[nameInput, roleInput, titleInput, modeSelect].forEach((el) => el.addEventListener('input', generate));
modeSelect.addEventListener('change', generate);
generateBtn.addEventListener('click', generate);
downloadBtn.addEventListener('click', download);
shareBtn.addEventListener('click', share);

window.addEventListener('load', () => {
  currentImage = createDefaultImage();
  drawScene();
});
