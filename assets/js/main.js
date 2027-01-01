// assets/js/main.js
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', () => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Mobile menu */
  const menuBtn = $('.menu-btn');
  const nav = $('#site-nav');
  const setMenu = (open) => {
    menuBtn.setAttribute('aria-expanded', open);
    nav.classList.toggle('is-open', open);
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.site-header')) setMenu(false);
  });

  /* Hero slideshow, with a pause control */
  const slides = $$('.slide');
  const pause = $('.hero__pause');
  if (slides.length && pause) {
    let current = 0;
    let timer = null;
    const next = () => {
      slides[current].classList.remove('is-active');
      current = (current + 1) % slides.length;
      slides[current].classList.add('is-active');
    };
    const run = (on) => {
      clearInterval(timer);
      timer = on ? setInterval(next, 5000) : null;
      pause.setAttribute('aria-pressed', !on);
    };
    pause.addEventListener('click', () => run(!timer));
    run(!reduced);
  }

  /* Photographs unfurl once. The observer watches the parent because a
     clipped element can report no visible area. */
  const unfurl = $$('.unfurl');
  if (reduced || !('IntersectionObserver' in window)) {
    unfurl.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      $$('.unfurl', e.target).forEach((el) => el.classList.add('is-in'));
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -12% 0px' });
    new Set(unfurl.map((el) => el.parentElement)).forEach((p) => io.observe(p));
  }

  /* The cord threads down through the ola leaves as you scroll */
  const bundles = $$('.bundle');
  if (bundles.length && !reduced) {
    let queued = false;
    const reached = new Map();
    const thread = () => {
      queued = false;
      bundles.forEach((b) => {
        const r = b.getBoundingClientRect();
        const done = (innerHeight * 0.85 - r.top) / r.height;
        reached.set(b, Math.min(1, Math.max(reached.get(b) || 0, done)));
        b.style.setProperty('--thread', reached.get(b).toFixed(3));
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(thread); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    thread();
  }

  /* Strips: previous / next buttons */
  $$('[data-strip]').forEach((box) => {
    const strip = $('.strip', box);
    const [prev, next] = $$('.arrows button', box);
    const update = () => {
      prev.disabled = strip.scrollLeft < 8;
      next.disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8;
    };
    const move = (dir) => strip.scrollBy({ left: dir * strip.clientWidth * 0.8, behavior: reduced ? 'auto' : 'smooth' });
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    strip.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(strip);
    $$('img', strip).forEach((img) => img.addEventListener('load', update));
    update();
  });

  /* Gallery lightbox */
  const box = $('.lightbox');
  if (box) {
    const photos = $$('.gallery button');
    const big = $('img', box);
    let at = 0;
    const show = (i) => {
      at = (i + photos.length) % photos.length;
      const img = $('img', photos[at]);
      big.src = img.src;
      big.alt = img.alt;
    };
    photos.forEach((b, i) => b.addEventListener('click', () => { show(i); box.showModal(); }));
    $('[data-prev]', box).addEventListener('click', () => show(at - 1));
    $('[data-next]', box).addEventListener('click', () => show(at + 1));
    $('[data-close]', box).addEventListener('click', () => box.close());
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
  }

  /* YouTube: load the player only when asked. The list is the channel's own
     uploads, so new videos join the player's queue without a code change. */
  $$('[data-youtube]').forEach((player) => {
    $('button', player).addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${player.dataset.youtube}?list=${player.dataset.list}&autoplay=1&rel=0&playsinline=1`;
      f.title = player.dataset.title;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      // Keep the thumbnail up, pulsing, until the player has loaded
      player.classList.add('is-loading');
      f.addEventListener('load', () => {
        player.classList.remove('is-loading');
        $('button', player)?.remove();
        f.focus();
      }, { once: true });
      player.append(f);
    }, { once: true });
  });

  /* Facebook: plain plugin iframes, created just before they scroll into view.
     Posts have a 350px minimum width, so narrower columns scale them down. */
  const loadFacebook = (el) => {
    const { fb, href, title } = el.dataset;
    const url = encodeURIComponent(href);
    const f = document.createElement('iframe');
    f.title = title;
    f.allow = 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen';
    f.allowFullscreen = true;
    if (fb === 'video') {
      f.src = `https://www.facebook.com/plugins/video.php?href=${url}&show_text=false&width=${el.clientWidth}&height=${el.clientHeight}`;
    } else {
      const ratio = Number(el.dataset.ratio);
      const w = Math.min(500, Math.max(350, el.clientWidth));
      const h = ratio ? Math.round(w * ratio + Number(el.dataset.extra)) : 640;
      const scale = el.clientWidth / w;
      f.style.cssText = `width:${w}px;height:${h}px;transform:scale(${scale})`;
      el.style.height = `${Math.round(h * scale)}px`;
      f.src = fb === 'page'
        ? `https://www.facebook.com/plugins/page.php?href=${url}&tabs=timeline&width=${w}&height=${h}&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=false`
        : `https://www.facebook.com/plugins/post.php?href=${url}&show_text=true&width=${w}`;
    }
    el.replaceChildren(f);
  };
  const embeds = $$('[data-fb]');
  if (embeds.length) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { io.unobserve(e.target); loadFacebook(e.target); }
    }), { rootMargin: '500px' });
    embeds.forEach((el) => io.observe(el));
  }

  /* Contact form (Formspree) */
  const form = $('#my-form');
  if (form) {
    const status = $('#my-form-status');
    const button = $('#my-form-button');
    const say = (text, isError) => {
      status.textContent = text;
      status.classList.toggle('is-error', isError);
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      button.disabled = true;
      say('', false);
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (res.ok) {
          form.reset();
          say('Thank you! Your message has been sent successfully.', false);
        } else {
          const data = await res.json().catch(() => ({}));
          say(data.errors ? data.errors.map((x) => x.message).join(', ') : 'There was a problem submitting your form.', true);
        }
      } catch {
        say('There was a problem submitting your form.', true);
      }
      button.disabled = false;
    });
  }
});
