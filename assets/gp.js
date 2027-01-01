(function () {
  'use strict';
  var G = window.GP || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function money(cents) {
    var f = G.money || '{{amount}}';
    var n = (cents || 0) / 100;
    var two = n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var none = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return f.replace(/\{\{\s*(\w+)\s*\}\}/, function (_, k) {
      if (k === 'amount_no_decimals') return none;
      if (k === 'amount_with_comma_separator') return n.toFixed(2).replace('.', ',');
      if (k === 'amount_no_decimals_with_comma_separator') return none.replace(/,/g, '.');
      return two;
    });
  }

  /* Header */
  var hd = $('[data-gp-header]');
  if (hd) {
    var onScroll = function () { hd.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Drawers */
  var lastFocus = null;
  function openDrawer(name) {
    var d = $('[data-gp-drawer="' + name + '"]');
    if (!d) return false;
    $$('[data-gp-drawer].is-open').forEach(function (o) { if (o !== d) closeDrawer(o); });
    lastFocus = document.activeElement;
    d.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add('is-open'); }); });
    document.body.classList.add('gp-lock');
    $$('[data-gp-open="' + name + '"][aria-expanded]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    if (name === 'cart') renderCart();
    setTimeout(function () {
      var f = name === 'search' ? $('[data-gp-q]', d) : $('button, a, input', d);
      if (f) f.focus({ preventScroll: true });
    }, 60);
    return true;
  }
  function closeDrawer(d) {
    if (!d || !d.classList.contains('is-open')) return;
    d.classList.remove('is-open');
    setTimeout(function () { if (!d.classList.contains('is-open')) d.hidden = true; }, 460);
    $$('[data-gp-open="' + d.getAttribute('data-gp-drawer') + '"][aria-expanded]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (!$('[data-gp-drawer].is-open')) document.body.classList.remove('gp-lock');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-gp-open]');
    if (o) { if (openDrawer(o.getAttribute('data-gp-open'))) e.preventDefault(); return; }
    var c = e.target.closest('[data-gp-close]');
    if (c) { closeDrawer(c.closest('[data-gp-drawer]')); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var z = $('[data-gp-zoombox]:not([hidden])');
      if (z) { z.hidden = true; if (z._from) z._from.focus(); return; }
      $$('[data-gp-drawer].is-open').forEach(closeDrawer);
    }
    if (e.key === 'Tab') {
      var d = $('[data-gp-drawer].is-open');
      if (!d) return;
      var f = $$('a[href], button:not([disabled]), input, select, textarea', d).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (!d.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); return; }
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* Toast */
  var toastT;
  function toast(msg) {
    var t = $('[data-gp-toast]');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }

  /* Cart */
  function setCount(n, pop) {
    $$('[data-gp-count]').forEach(function (c) {
      c.textContent = n; c.hidden = !n;
      if (pop) { c.classList.remove('is-pop'); void c.offsetWidth; c.classList.add('is-pop'); }
    });
    var t = $('[data-gp-count-t]');
    if (t) t.textContent = n ? '(' + n + ')' : '';
  }
  function img(url, w) {
    if (!url) return '';
    return url + (url.indexOf('?') > -1 ? '&' : '?') + 'width=' + w;
  }
  function renderCart(cart) {
    var body = $('[data-gp-cart-body]'), foot = $('[data-gp-cart-foot]');
    if (!body) return Promise.resolve();
    var p = cart ? Promise.resolve(cart) : fetch((G.routes.cart || '/cart') + '.js', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); });
    return p.then(function (c) {
      setCount(c.item_count);
      if (!c.item_count) {
        foot.hidden = true;
        body.innerHTML = '<div class="gp-cart-empty"><p class="gp-h3">Your bag is empty</p><p>Every stone is one of one. Find yours.</p><a class="gp-btn" href="' + esc(G.all || '/collections/gemstones') + '">Explore the stones</a></div>';
        return;
      }
      body.innerHTML = '<ul class="gp-lines">' + c.items.map(function (it, i) {
        var opts = it.product_has_only_default_variant ? '' : '<p class="gp-line-v">' + esc(it.variant_title || '') + '</p>';
        return '<li class="gp-line" data-line="' + (i + 1) + '">' +
          '<a class="gp-line-m" href="' + esc(it.url) + '">' + (it.image ? '<img src="' + esc(img(it.image, 240)) + '" alt="" loading="lazy" width="84" height="84">' : '') + '</a>' +
          '<div class="gp-line-b"><a class="gp-line-t" href="' + esc(it.url) + '">' + esc(it.product_title) + '</a>' + opts +
          '<div class="gp-line-r"><span class="gp-qty"><button type="button" data-q="-1" aria-label="Decrease">−</button><span>' + it.quantity + '</span><button type="button" data-q="1" aria-label="Increase">+</button></span>' +
          '<button type="button" class="gp-line-x" data-q="0">Remove</button></div></div>' +
          '<p class="gp-line-p">' + money(it.final_line_price) + '</p></li>';
      }).join('') + '</ul>';
      foot.hidden = false;
      var st = $('[data-gp-subtotal]');
      if (st) st.textContent = money(c.total_price);
    }).catch(function () {
      body.innerHTML = '<div class="gp-cart-empty"><p>We could not load your bag.</p><a class="gp-btn" href="' + esc(G.routes.cart || '/cart') + '">Open bag</a></div>';
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gp-cart-body] [data-q]');
    if (!b) return;
    var li = b.closest('[data-line]');
    var cur = parseInt($('.gp-qty span', li).textContent, 10) || 0;
    var d = parseInt(b.getAttribute('data-q'), 10);
    var q = d === 0 ? 0 : Math.max(0, cur + d);
    li.style.opacity = '.45';
    fetch((G.routes.change || '/cart/change') + '.js', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ line: parseInt(li.getAttribute('data-line'), 10), quantity: q })
    }).then(function (r) { return r.json(); }).then(function (c) {
      if (c && c.items) renderCart(c); else { li.style.opacity = ''; toast(c.description || 'Could not update the bag'); renderCart(); }
    }).catch(function () { li.style.opacity = ''; toast('Could not update the bag'); });
  });

  function addToCart(id, btn) {
    if (btn) btn.classList.add('is-busy');
    return fetch((G.routes.add || '/cart/add') + '.js', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items: [{ id: id, quantity: 1 }] })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (res) {
      if (btn) btn.classList.remove('is-busy');
      if (!res.ok) { toast(res.j.description || res.j.message || 'Could not add this stone'); return; }
      return fetch((G.routes.cart || '/cart') + '.js').then(function (r) { return r.json(); }).then(function (c) {
        setCount(c.item_count, true);
        openDrawer('cart');
        renderCart(c);
      });
    }).catch(function () { if (btn) btn.classList.remove('is-busy'); toast('Could not add this stone'); });
  }

  /* AstroAura rails: add to cart, arrows, tabs */
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-aa-rd-cart]'); if (!f) return;
    e.preventDefault(); addToCart(+f.querySelector('[name=id]').value, f.querySelector('.add'));
  });
  $$('.aa .sbtn').forEach(function (b) {
    var sec = b.closest('section');
    function track() { var ts = sec.querySelectorAll('.sld'); for (var i = 0; i < ts.length; i++) if (ts[i].offsetParent) return ts[i]; return ts[0]; }
    function sync() { var t = track(); if (!t) return; var end = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4; b.disabled = b.classList.contains('snext') ? end : t.scrollLeft <= 4; }
    b.addEventListener('click', function () {
      var t = track(), c = t && t.querySelector('.pcard'); if (!t) return;
      var step = (c ? c.getBoundingClientRect().width : 272) + (parseFloat(getComputedStyle(t).columnGap) || 10);
      t.scrollBy({ left: b.classList.contains('snext') ? step * 2 : -step * 2, behavior: 'smooth' });
    });
    sec.querySelectorAll('.sld').forEach(function (t) { t.addEventListener('scroll', sync, { passive: true }); });
    sec.addEventListener('aast:tab', sync); sync();
  });
  $$('section.aa[id^="aast-"]').forEach(function (root) {
    if (root.dataset.init) return; root.dataset.init = 1;
    var tabs = root.querySelectorAll('.aast-tab'), panels = root.querySelectorAll('.aast-panel');
    function pick(i) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (pn, k) { pn.hidden = k !== i; var tpl = k === i && pn.querySelector('template[data-aast-cards]'); if (tpl) tpl.replaceWith(tpl.content); });
      var va = root.querySelector('[data-aast-vall]'); if (va && tabs[i].dataset.url) va.href = tabs[i].dataset.url;
      root.dispatchEvent(new Event('aast:tab'));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i); });
      t.addEventListener('keydown', function (e) { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var n = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; pick(n); tabs[n].focus(); });
    });
  });

  /* Glass reveal */
  if ('IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var rio = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.aa .sh, .aa .aast-tabs, .aa .purpx-t, .aa .cert, .aa .aa-hf__list, .aa .aa-hf__card, .aa .gx-step, .aa .sld').forEach(function (el, i) {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add('gx-r'); el.style.transitionDelay = (el.classList.contains('purpx-t') || el.classList.contains('gx-step') ? (i % 5) * 60 : 0) + 'ms'; rio.observe(el);
    });
  }
  $$('[data-gx-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var u = window.location.href.split('?')[0];
      if (navigator.share) navigator.share({ title: document.title, url: u }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('Link copied'); });
    });
  });

  /* Product page */
  var pdp = $('[data-gp-pdp]');
  if (pdp) {
    var variants = [];
    try { variants = JSON.parse($('[data-gp-variants]', pdp).textContent); } catch (e) {}
    var form = $('[data-gp-form]', pdp);
    var vid = $('[data-gp-vid]', pdp);
    var addB = $('[data-gp-add]', pdp), addT = $('[data-gp-add-t]', pdp), add2 = $('[data-gp-add2]', pdp);
    var pEl = $('[data-gp-p]', pdp), cEl = $('[data-gp-c]', pdp), p2 = $('[data-gp-p2]', pdp);
    var current = variants.filter(function (v) { return String(v.id) === vid.value; })[0] || variants[0];
    var fsets = $$('[data-gp-opt]', pdp);

    var pick = function (e, init) {
      var sel = current ? current.options.slice() : [];
      fsets.forEach(function (fs) {
        var i = parseInt(fs.getAttribute('data-gp-opt'), 10);
        var c = $('input:checked', fs);
        if (c) sel[i] = c.value;
      });
      var v = variants.filter(function (x) { return x.options.every(function (o, i) { return o === sel[i]; }); })[0];
      if (!v) {
        var cfs = e && e.target && e.target.closest ? e.target.closest('[data-gp-opt]') : null;
        var changed = cfs ? parseInt(cfs.getAttribute('data-gp-opt'), 10) : null;
        v = variants.filter(function (x) { return changed == null || x.options[changed] === sel[changed]; })[0];
        if (v) fsets.forEach(function (fs) {
          var i = parseInt(fs.getAttribute('data-gp-opt'), 10);
          $$('input', fs).forEach(function (r) { r.checked = r.value === v.options[i]; });
        });
      }
      if (!v) return;
      current = v;
      vid.value = v.id;
      fsets.forEach(function (fs) {
        var i = parseInt(fs.getAttribute('data-gp-opt'), 10);
        var l = $('[data-gp-opt-v]', fs); if (l) l.textContent = v.options[i];
        $$('.gp-pill', fs).forEach(function (pl) {
          var val = $('input', pl).value;
          var test = v.options.slice(); test[i] = val;
          var ok = variants.some(function (x) { return x.options.every(function (o, k) { return o === test[k]; }); });
          pl.classList.toggle('is-na', !ok);
        });
      });
      var pz = money(v.price).replace(/[.,]00(?=\D*$)/, '');
      pEl.textContent = pz;
      if (p2) p2.textContent = pz;
      if (v.compare_at_price && v.compare_at_price > v.price) { cEl.textContent = money(v.compare_at_price); cEl.hidden = false; } else cEl.hidden = true;
      [addB, add2].forEach(function (b) { if (b) b.disabled = !v.available; });
      if (addT) addT.textContent = v.available ? 'Add to bag' : 'Reserved';
      if (add2) add2.textContent = v.available ? 'Add to bag' : 'Reserved';
      if (!init && window.history.replaceState) {
        var u = new URL(window.location.href); u.searchParams.set('variant', v.id);
        window.history.replaceState({}, '', u.toString());
      }
    };
    fsets.forEach(function (fs) { fs.addEventListener('change', pick); });
    if (fsets.length) pick(null, true);
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); addToCart(parseInt(vid.value, 10), addB); });
    if (add2) add2.addEventListener('click', function () { addToCart(parseInt(vid.value, 10), add2); });

    /* Gallery */
    var track = $('[data-gp-gal-track]', pdp);
    if (track) {
      var slides = $$('.gp-gal-s', track), thumbs = $$('[data-gp-go]', pdp), dots = $$('.gp-gal-dots i', pdp);
      var setOn = function (i) {
        thumbs.forEach(function (t, k) { t.classList.toggle('is-on', k === i); });
        dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
      };
      thumbs.forEach(function (t, k) {
        t.addEventListener('click', function () { slides[k].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' }); setOn(k); });
      });
      var raf;
      track.addEventListener('scroll', function () {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { setOn(Math.round(Math.abs(track.scrollLeft) / track.clientWidth)); });
      }, { passive: true });
    }

    /* Sticky buy bar */
    var sticky = $('[data-gp-sticky-buy]', pdp);
    if (sticky && addB && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var r = en[0];
        sticky.classList.toggle('is-on', !r.isIntersecting && r.boundingClientRect.top < 0);
      }).observe(addB);
    }

    /* Certificate zoom */
    var zb = $('[data-gp-zoombox]');
    $$('[data-gp-zoom]').forEach(function (b) {
      b.addEventListener('click', function () { $('img', zb).src = b.getAttribute('data-gp-zoom'); zb.hidden = false; zb._from = b; var c = $('[data-gp-zclose]', zb); if (c) c.focus(); });
    });
    if (zb) zb.addEventListener('click', function (e) { if (e.target === zb || e.target.closest('[data-gp-zclose]')) { zb.hidden = true; if (zb._from) zb._from.focus(); } });
  }

  /* Choose by stone */
  $$('[data-gp-stones]').forEach(function (sec) {
    var btns = $$('[data-gp-st]', sec), panels = $$('.gp-stp', sec);
    var sel = function (i, focus) {
      btns.forEach(function (x, k) { x.setAttribute('aria-selected', k === i ? 'true' : 'false'); x.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (p, k) { p.hidden = k !== i; p.classList.toggle('is-on', k === i); });
      if (focus) btns[i].focus();
    };
    btns.forEach(function (b, i) {
      b.tabIndex = i === 0 ? 0 : -1;
      b.addEventListener('click', function () { sel(i); });
      b.addEventListener('keydown', function (e) {
        var rtl = document.documentElement.dir === 'rtl', n = btns.length, j = null;
        if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1;
        else if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j === null) return;
        e.preventDefault(); sel((j + n) % n, true);
      });
    });
  });

  /* Sort */
  $$('[data-gp-sort]').forEach(function (s) {
    s.addEventListener('change', function () {
      var u = new URL(window.location.href);
      u.searchParams.set('sort_by', s.value); u.searchParams.delete('page');
      window.location.href = u.toString();
    });
  });

  /* Predictive search */
  var q = $('[data-gp-q]'), res = $('[data-gp-results]');
  if (q && res) {
    var base = res.innerHTML, qt, ctl;
    q.addEventListener('input', function () {
      clearTimeout(qt);
      var term = q.value.trim();
      if (term.length < 2) { res.innerHTML = base; return; }
      qt = setTimeout(function () {
        if (ctl) ctl.abort();
        ctl = window.AbortController ? new AbortController() : null;
        fetch((G.routes.search || '/search/suggest') + '.json?q=' + encodeURIComponent(term) + '&resources[type]=product&resources[limit]=8', ctl ? { signal: ctl.signal } : {})
          .then(function (r) { return r.json(); }).then(function (j) {
            var ps = (j.resources && j.resources.results && j.resources.results.products) || [];
            if (!ps.length) { res.innerHTML = '<p class="gp-k">No stones match “' + esc(term) + '”</p>'; return; }
            res.innerHTML = '<p class="gp-k">Stones</p><div class="gp-sr-g">' + ps.map(function (p) {
              return '<a class="gp-card-a" href="' + esc(p.url) + '"><div class="gp-card-m">' + (p.image ? '<img src="' + esc(img(p.image, 400)) + '" alt="" loading="lazy">' : '') + '</div><div class="gp-card-b"><h3 class="gp-card-t">' + esc(p.title) + '</h3><p class="gp-card-p">' + money(Math.round(parseFloat(p.price) * 100)) + '</p></div></a>';
            }).join('') + '</div><p style="margin-top:20px"><a class="gp-link" href="' + esc(((G.root || '/') + '/search').replace('//', '/')) + '?type=product&q=' + encodeURIComponent(term) + '">See all results</a></p>';
          }).catch(function () {});
      }, 180);
    });
  }

  /* Announcement bar */
  var bm = $$('.gp-bar-m');
  if (bm.length > 1) { var bi = 0; setInterval(function () { bm[bi].classList.remove('is-on'); bi = (bi + 1) % bm.length; bm[bi].classList.add('is-on'); }, 4500); }

  /* Hero slides */
  $$('[data-gp-slides]').forEach(function (sl) {
    var tr = sl.querySelector('[data-gp-sl-track]'); if (!tr) return;
    var ss = tr.children, dots = sl.querySelectorAll('[data-gp-sl-dot]'), cur = 0, tm;
    var rtl = document.documentElement.dir === 'rtl';
    function go(i) { cur = (i + ss.length) % ss.length; tr.scrollTo({ left: (rtl ? -1 : 1) * cur * tr.clientWidth, behavior: 'smooth' }); }
    function auto() { clearInterval(tm); if (ss.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) tm = setInterval(function () { go(cur + 1); }, 6500); }
    tr.addEventListener('scroll', function () {
      var i = Math.round(Math.abs(tr.scrollLeft) / tr.clientWidth);
      cur = i; dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
    }, { passive: true });
    dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.getAttribute('data-gp-sl-dot')); auto(); }); });
    var pv = sl.querySelector('[data-gp-sl-prev]'), nx = sl.querySelector('[data-gp-sl-next]');
    if (pv) pv.addEventListener('click', function () { go(cur - 1); auto(); });
    if (nx) nx.addEventListener('click', function () { go(cur + 1); auto(); });
    sl.addEventListener('pointerdown', function () { clearInterval(tm); });
    sl.addEventListener('mouseenter', function () { clearInterval(tm); });
    sl.addEventListener('mouseleave', auto);
    auto();
  });

  /* Reveal */
  var rv = $$('[data-gp-reveal]');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('is-in'); });

  /* Pause offscreen videos */
  if ('IntersectionObserver' in window) {
    var vo = new IntersectionObserver(function (en) {
      en.forEach(function (x) { var v = x.target; if (x.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); });
    });
    $$('video[autoplay]').forEach(function (v) { v.muted = true; vo.observe(v); });
  }
})();
