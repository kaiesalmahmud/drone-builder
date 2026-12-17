// Resize the same live page to preserve in-progress lessons across rotations.
const frame = document.querySelector('iframe');
const sizes = { compact:[360,640], phone:[390,844], landscape:[844,390], tablet:[768,1024], laptop:[1366,768] };
function resize() {
  const [width,height] = sizes[location.hash.slice(1)] || sizes.phone;
  const scale = Math.min(1, (innerHeight-60)/height, (innerWidth-12)/width);
  frame.width = width;
  frame.height = height;
  frame.style.transform = 'scale('+scale+') translate(-50%, -50%)';
}
window.addEventListener('hashchange',resize);
window.addEventListener('resize',resize);
resize();
