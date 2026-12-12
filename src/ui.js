export function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
export function button(text, doIt, cls) {
  const b = node('button', text, cls);
  b.type = 'button';
  b.onclick = doIt;
  return b;
}
export function row(...items) {
  const div = node('div', null, 'row');
  div.append(...items);
  return div;
}
export function detail(title, value) {
  const d = node('details');
  d.append(node('summary', title));
  d.ontoggle = () => {
    if (d.open && !d.querySelector('pre'))
      d.append(node('pre', typeof value === 'string' ? value : JSON.stringify(value, null, 2)));
  };
  return d;
}
