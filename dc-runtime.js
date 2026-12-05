/* Trình chạy nhỏ cho các màn thiết kế HDAC: {{biến}}, <sc-for>, <sc-if>, onClick, setState. */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(u) {
      const patch = typeof u === 'function' ? u(this.state) : u;
      this.state = Object.assign({}, this.state, patch);
      schedule();
    }
    forceUpdate() { schedule(); }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([\w$.]+)\s*\}\}/g;
  const WHOLE = /^\{\{\s*([\w$.]+)\s*\}\}$/;
  const lookup = (scope, path) => {
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  };
  const interp = (s, scope) => s.replace(HOLE, (_, p) => { const v = lookup(scope, p); return v == null ? '' : String(v); });

  function process(node, scope) {
    if (node.nodeType === 3) { if (node.nodeValue.includes('{{')) node.nodeValue = interp(node.nodeValue, scope); return [node]; }
    if (node.nodeType !== 1) return [node];
    const tag = node.tagName.toLowerCase();
    if (tag === 'sc-for') {
      const list = lookup(scope, (node.getAttribute('list').match(WHOLE) || [])[1] || '') || [];
      const as = node.getAttribute('as') || 'item';
      const out = [];
      list.forEach((item, i) => {
        const s = Object.assign({}, scope, { [as]: item, $index: i });
        Array.from(node.childNodes).forEach((c) => out.push(...process(c.cloneNode(true), s)));
      });
      return out;
    }
    if (tag === 'sc-if') {
      const v = lookup(scope, (node.getAttribute('value').match(WHOLE) || [])[1] || '');
      if (!v) return [];
      const out = [];
      Array.from(node.childNodes).forEach((c) => out.push(...process(c.cloneNode(true), scope)));
      return out;
    }
    Array.from(node.attributes).forEach((a) => {
      if (!a.value.includes('{{')) return;
      const m = a.value.match(WHOLE);
      if (a.name.startsWith('on') && m) {
        const fn = lookup(scope, m[1]);
        node.removeAttribute(a.name);
        if (typeof fn === 'function') node.addEventListener(a.name.slice(2), fn);
      } else {
        node.setAttribute(a.name, interp(a.value, scope));
      }
    });
    const kids = Array.from(node.childNodes);
    kids.forEach((c) => {
      const res = process(c, scope);
      if (res.length !== 1 || res[0] !== c) { res.forEach((r) => node.insertBefore(r, c)); node.removeChild(c); }
    });
    return [node];
  }

  let tpl, root, comp, queued = false;
  function render() {
    queued = false;
    const vals = comp.renderVals ? comp.renderVals() : {};
    const frag = document.createDocumentFragment();
    Array.from(tpl.content.childNodes).forEach((c) => process(c.cloneNode(true), vals).forEach((n) => frag.appendChild(n)));
    root.replaceChildren(frag);
  }
  function schedule() { if (!queued && comp) { queued = true; requestAnimationFrame(render); } }

  document.addEventListener('DOMContentLoaded', () => {
    tpl = document.getElementById('dc-template');
    root = document.getElementById('dc-root');
    const code = document.getElementById('dc-logic').textContent;
    const Component = new Function('DCLogic', code + '\n;return Component;')(DCLogic);
    comp = new Component({});
    render();
    if (comp.componentDidMount) comp.componentDidMount();
  });
})();
