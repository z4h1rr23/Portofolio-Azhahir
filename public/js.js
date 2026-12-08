(function () {
    'use strict';
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;

    // ---------- Toast ----------
    const toast = $('#toast');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    let toastTimer;
    function showToast(msg, type) {
        toast.textContent = msg;
        toast.className = 'toast show' + (type === 'error' ? ' error' : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 4500);
    }

    // ---------- Theme ----------
    const themeBtn = $('#themeToggle');
    function setTheme(t) {
        root.setAttribute('data-theme', t);
        try { localStorage.setItem('theme', t); } catch (e) {}
        themeBtn.innerHTML = t === 'light' ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
        themeBtn.setAttribute('aria-label', t === 'light' ? 'Ganti ke mode gelap' : 'Ganti ke mode terang');
        const meta = $('meta[name="theme-color"]');
        if (meta) meta.content = t === 'light' ? '#f4f5f9' : '#08080e';
    }
    setTheme(root.getAttribute('data-theme') || 'dark');
    themeBtn.addEventListener('click', () => setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light'));

    // ---------- Dynamic values ----------
    $('#year').textContent = new Date().getFullYear();
    const now = new Date();
    $('#monthsLearning').dataset.target = (now.getFullYear() - 2025) * 12 + now.getMonth() - 6; // sejak Juli 2025

    // ---------- Particles ----------
    if (!reduceMotion) {
        const container = $('#particles');
        for (let i = 0; i < 40; i++) {
            const p = document.createElement('div');
            const size = (2 + Math.random() * 3) + 'px';
            p.className = 'particle';
            p.style.cssText = 'left:' + Math.random() * 100 + '%;top:' + (60 + Math.random() * 40) + '%;width:' + size + ';height:' + size +
                ';animation-duration:' + (6 + Math.random() * 10) + 's;animation-delay:' + Math.random() * 8 + 's';
            container.appendChild(p);
        }
    }

    // ---------- Typing ----------
    (function () {
        const texts = ['Web Developer', 'Front-End Enthusiast', 'Pelajar RPL — SMKN 20 Jakarta', 'UI/UX Explorer', 'Siap Magang'];
        const el = $('.typed-text');
        if (reduceMotion) { el.textContent = texts[0]; return; }
        let ti = 0, ci = 0, del = false;
        (function type() {
            const cur = texts[ti];
            ci += del ? -1 : 1;
            el.textContent = cur.substring(0, ci);
            let speed = del ? 40 : 80;
            if (!del && ci === cur.length) { speed = 2000; del = true; }
            else if (del && ci === 0) { del = false; ti = (ti + 1) % texts.length; speed = 400; }
            setTimeout(type, speed);
        })();
    })();

    // ---------- Scroll: navbar, back-to-top, active link (satu listener, di-throttle) ----------
    const navbar = $('#navbar'), backToTop = $('#backToTop');
    const sections = $$('section[id]'), navLinks = $$('.nav-link');
    let ticking = false;
    function onScroll() {
        const y = window.scrollY;
        navbar.classList.toggle('scrolled', y > 50);
        backToTop.classList.toggle('show', y > 500);
        let current = sections[0].id;
        sections.forEach(s => { if (s.getBoundingClientRect().top <= 120) current = s.id; });
        if (window.innerHeight + y >= document.documentElement.scrollHeight - 2) current = sections[sections.length - 1].id;
        navLinks.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + current));
        ticking = false;
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener('load', onScroll);
    onScroll();
    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

    // ---------- Hamburger ----------
    const hamburger = $('#hamburger'), navMenu = $('#navMenu');
    function setMenu(open) {
        hamburger.classList.toggle('active', open);
        navMenu.classList.toggle('active', open);
        hamburger.setAttribute('aria-expanded', String(open));
    }
    hamburger.addEventListener('click', () => setMenu(!navMenu.classList.contains('active')));
    hamburger.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hamburger.click(); } });
    navLinks.forEach(l => l.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

    // ---------- Reveal + counters (IntersectionObserver) ----------
    const reveals = $$('.reveal');
    if ('IntersectionObserver' in window && !reduceMotion) {
        const io = new IntersectionObserver(entries => entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
        }), { rootMargin: '0px 0px -80px 0px' });
        reveals.forEach(el => io.observe(el));
    } else {
        reveals.forEach(el => el.classList.add('visible'));
    }

    const counters = $$('.stat-number');
    function runCounters() {
        const t0 = performance.now(), dur = reduceMotion ? 0 : 1800;
        function frame(t) {
            const k = dur ? Math.min((t - t0) / dur, 1) : 1;
            counters.forEach(c => { c.textContent = Math.round(parseInt(c.dataset.target, 10) * (1 - Math.pow(1 - k, 3))) + '+'; });
            if (k < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }
    if ('IntersectionObserver' in window && counters[0]) {
        const cio = new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { runCounters(); o.disconnect(); } }, { threshold: 0.3 });
        cio.observe(counters[0].closest('.about-stats') || counters[0]);
    } else { runCounters(); }

    // ---------- Contact form + upload ----------
    const MAX = 4 * 1024 * 1024, ALLOWED = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'txt'];
    const form = $('#contactForm'), dz = $('#dropzone'), input = $('#file'), prev = $('#filePreview');
    const thumb = $('#fileThumb'), icon = $('#fileIcon'), fname = $('#fileName'), finfo = $('#fileInfo');
    let objUrl = null;
    const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB';

    function clearFile() {
        input.value = '';
        if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
        thumb.removeAttribute('src');
        prev.hidden = true;
    }
    function acceptFile(f) {
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        if (!ALLOWED.includes(ext)) { showToast('Format .' + ext + ' tidak didukung. Pakai TXT, PDF, JPG, PNG, atau WEBP.', 'error'); return false; }
        if (f.size === 0) { showToast('File kosong. Pilih file lain.', 'error'); return false; }
        if (f.size > MAX) { showToast('Ukuran ' + fmtSize(f.size) + ' melebihi batas 4 MB.', 'error'); return false; }
        const dt = new DataTransfer();
        dt.items.add(f);
        input.files = dt.files;
        if (objUrl) URL.revokeObjectURL(objUrl);
        const isImg = f.type.startsWith('image/');
        objUrl = isImg ? URL.createObjectURL(f) : null;
        thumb.hidden = !isImg;
        icon.hidden = isImg;
        if (isImg) thumb.src = objUrl; else icon.innerHTML = '<i class="fas ' + (ext === 'pdf' ? 'fa-file-pdf' : 'fa-file-lines') + '"></i>';
        fname.textContent = f.name;
        finfo.textContent = ext.toUpperCase() + ', ' + fmtSize(f.size);
        prev.hidden = false;
        showToast('File siap dikirim: ' + f.name);
        return true;
    }
    dz.addEventListener('click', () => input.click());
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { const f = input.files[0]; if (f && !acceptFile(f)) clearFile(); });
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('dragover'); }));
    dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) acceptFile(f); });
    $('#fileRemove').addEventListener('click', clearFile);

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = id => $('#' + id).value.trim();
        if (!v('name') || !v('subject') || v('message').length < 10) { showToast('Lengkapi nama, subjek, dan pesan (minimal 10 karakter).', 'error'); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) { showToast('Format email belum benar.', 'error'); return; }

        const btn = form.querySelector('button[type="submit"]');
        const label = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';
        btn.disabled = true;
        try {
            const res = await fetch('/api/contact', { method: 'POST', body: new FormData(form) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Gagal mengirim pesan. Coba lagi nanti.');
            showToast('Pesan terkirim. Terima kasih, ' + v('name') + '.');
            form.reset();
            clearFile();
        } catch (err) {
            showToast(err instanceof TypeError ? 'Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.' : err.message, 'error');
        } finally {
            btn.innerHTML = label;
            btn.disabled = false;
        }
    });
})();
