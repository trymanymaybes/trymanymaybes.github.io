const steps = new Set(['#artwork', '#masks', '#motion', '#timing', '#export']);
const tutorial = new URL('../gif-tutorial.html', import.meta.url);
if (steps.has(location.hash)) tutorial.hash = location.hash;
location.replace(tutorial);
