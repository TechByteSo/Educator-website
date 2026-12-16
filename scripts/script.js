document.documentElement.classList.remove('no-js');

// Без скрипта ссылки ведут прямо на PDF; со скриптом — на страницу материала.
document.querySelectorAll('a[data-material-id]').forEach((link) => {
    link.href = 'documents/view.html?id=' + encodeURIComponent(link.dataset.materialId);
});

const siteHeader = document.querySelector(".site-header");
if (siteHeader) {
    const updateHeaderHeight = () => {
        const height = Math.ceil(siteHeader.getBoundingClientRect().height);
        document.documentElement.style.setProperty("--site-header-height", height + "px");
    };
    updateHeaderHeight();
    if ("ResizeObserver" in window) {
        new ResizeObserver(updateHeaderHeight).observe(siteHeader, { box: "border-box" });
    } else {
        window.addEventListener("resize", updateHeaderHeight);
    }
}

function scrollToHashTarget(el) {
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" });
}

(function initThemeSwitcher() {
    const THEME_KEY = 'educator-theme';
    const themes = {
        'ink-violet-light': { color: '#f9f2fe' },
        'ink-violet-dark': { color: '#190d23' }
    };
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    const themeButtons = document.querySelectorAll('[data-theme-button]');

    function setTheme(themeName) {
        const theme = themes[themeName] ? themeName : 'ink-violet-light';
        document.body.setAttribute('data-theme', theme);
        document.documentElement.setAttribute('data-theme', theme);
        if (metaThemeColor) {
            metaThemeColor.setAttribute('content', themes[theme].color);
        }
        themeButtons.forEach((button) => {
            const isActive = button.getAttribute('data-theme-button') === theme;
            button.classList.toggle('theme-switcher__btn--active', isActive);
            button.setAttribute('aria-pressed', String(isActive));
        });
        try {
            window.localStorage.setItem(THEME_KEY, theme);
        } catch (_) {}
    }

    themeButtons.forEach((button) => {
        button.addEventListener('click', () => {
            setTheme(button.getAttribute('data-theme-button'));
        });
    });

    try {
        // Сохраняем выбранную ранее тему после смены имени проекта.
        const savedTheme = window.localStorage.getItem(THEME_KEY) || window.localStorage.getItem('maxteachcard-theme');
        setTheme(savedTheme === 'ink-violet-dark' ? 'ink-violet-dark' : 'ink-violet-light');
    } catch (_) {
        setTheme('ink-violet-light');
    }
})();

// Мобильное меню
const menuToggle = document.querySelector('.site-header__toggle');
const navLinks = document.querySelector('.site-header__list');
const mobileMenuQuery = window.matchMedia('(max-width: 1600px)');

function setMenuOpen(isOpen) {
    if (!navLinks) return;
    navLinks.classList.toggle('site-header__list--open', isOpen);
    navLinks.inert = mobileMenuQuery.matches && !isOpen;
    if (menuToggle) {
        menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        menuToggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
    }
}

if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !navLinks.classList.contains('site-header__list--open');
        setMenuOpen(willOpen);
        if (willOpen) {
            const firstLink = navLinks.querySelector('a[href]');
            // visibility участвует в переходе: фокусируем после его применения.
            const focusFirstLink = () => {
                if (firstLink && navLinks.classList.contains('site-header__list--open') && document.activeElement === menuToggle) {
                    firstLink.focus({ preventScroll: true });
                }
            };
            navLinks.addEventListener('transitionend', focusFirstLink, { once: true });
            window.requestAnimationFrame(focusFirstLink);
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !navLinks.classList.contains('site-header__list--open')) return;
        e.preventDefault();
        setMenuOpen(false);
        menuToggle.focus({ preventScroll: true });
    });
    const syncMenuMode = () => {
        const focusWasInside = navLinks.contains(document.activeElement);
        setMenuOpen(false);
        if (mobileMenuQuery.matches && focusWasInside) menuToggle.focus({ preventScroll: true });
    };
    if (mobileMenuQuery.addEventListener) mobileMenuQuery.addEventListener('change', syncMenuMode);
    else mobileMenuQuery.addListener(syncMenuMode);
    syncMenuMode();
}

// Закрытие бургер-меню по клику на пустое место (только на мобильных)
document.addEventListener('click', function(e) {
    if (!navLinks || !window.matchMedia('(max-width: 1600px)').matches) return;
    if (!navLinks.classList.contains('site-header__list--open')) return;
    if (e.target.closest('.site-header__list') || e.target.closest('.site-header__toggle')) return;
    setMenuOpen(false);
});

// Якорная навигация сохраняет адрес раздела и стандартные действия со ссылками.
document.addEventListener('click', function(e) {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const href = anchor.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.getElementById(decodeURIComponent(href.slice(1)));
    if (!target) return;
    e.preventDefault();
    if (navLinks && navLinks.classList.contains('site-header__list--open')) setMenuOpen(false);
    if (window.location.hash !== href) window.history.pushState(null, '', href);
    scrollToHashTarget(target);
    if (anchor.classList.contains('skip-link') || anchor.closest('.site-header__list') || anchor.id === 'backToTop') {
        if (!target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
            target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
        }
        target.focus({ preventScroll: true });
    }
});

// Однократное мягкое появление секций без обхода элементов на каждом scroll.
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
        });
    }, { rootMargin: '0px 0px 5% 0px' });
    document.querySelectorAll('.section__title, .about__profile, .schedule__layout').forEach((element) => {
        revealObserver.observe(element);
    });
}

// Аккордеоны используют нативные details/summary и работают без JavaScript.

// Функции для слайдера
function sliderDotsFor(sliderId) {
    return document.querySelectorAll('.slider__dot[data-slider="' + sliderId + '"]');
}

function syncGalleryStatus(sliderId, index, total) {
    if (sliderId !== 'galleryTrack') return;
    const status = document.getElementById('galleryStatus');
    if (status) status.textContent = (index + 1) + ' из ' + total;
    const track = document.getElementById(sliderId);
    const slides = track ? track.querySelectorAll('.slider__slide') : [];
    slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== index)));
    const opener = document.getElementById('galleryOpen');
    const image = slides[index] && slides[index].querySelector('img');
    const container = track && track.closest('.slider__container');
    const imageWidth = image && Number(image.getAttribute('width'));
    const imageHeight = image && Number(image.getAttribute('height'));
    if (container && imageWidth > 0 && imageHeight > 0) {
        container.style.setProperty('--gallery-image-ratio', imageWidth / imageHeight);
    }
    if (opener) opener.setAttribute('aria-label', 'Открыть фотографию ' + (index + 1) + ' из ' + total + (image ? ': ' + image.alt : ''));
    sliderDotsFor(sliderId).forEach((dot, i) => {
        dot.tabIndex = i === index ? 0 : -1;
        if (i === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
    });
}

function changeSlide(sliderId, direction) {
    const slider = document.getElementById(sliderId);
    if (!slider) return;
    const slides = slider.querySelectorAll('.slider__slide');
    if (!slides.length) return;
    const dots = sliderDotsFor(sliderId);
    const currentIndex = parseInt(slider.dataset.currentIndex || 0, 10);

    let newIndex = currentIndex + direction;

    if (newIndex < 0) {
        newIndex = slides.length - 1;
    } else if (newIndex >= slides.length) {
        newIndex = 0;
    }

    slider.style.transform = `translateX(-${newIndex * 100}%)`;
    slider.dataset.currentIndex = newIndex;

    dots.forEach((dot, index) => {
        dot.classList.toggle('slider__dot--active', index === newIndex);
    });
    syncGalleryStatus(sliderId, newIndex, slides.length);
}

function goToSlide(sliderId, index) {
    const slider = document.getElementById(sliderId);
    if (!slider) return;
    const slides = slider.querySelectorAll('.slider__slide');
    const n = slides.length;
    if (n === 0) return;
    const i = Math.max(0, Math.min(index, n - 1));
    const dots = sliderDotsFor(sliderId);

    slider.style.transform = `translateX(-${i * 100}%)`;
    slider.dataset.currentIndex = String(i);

    dots.forEach((dot, j) => {
        dot.classList.toggle('slider__dot--active', j === i);
    });
    syncGalleryStatus(sliderId, i, n);
}

document.addEventListener('DOMContentLoaded', function() {
    const galleryTrack = document.getElementById('galleryTrack');
    const galleryDots = document.getElementById('galleryDots');
    if (galleryTrack && galleryDots && !galleryDots.childElementCount) {
        const slides = galleryTrack.querySelectorAll('.slider__slide');
        slides.forEach((_, index) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'slider__dot' + (index === 0 ? ' slider__dot--active' : '');
            dot.dataset.slider = 'galleryTrack';
            dot.dataset.index = String(index);
            dot.setAttribute('aria-label', 'Фотография ' + (index + 1) + ' из ' + slides.length);
            galleryDots.appendChild(dot);
        });
        syncGalleryStatus('galleryTrack', 0, slides.length);
    }

    document.addEventListener('click', function(e) {
        const arrowBtn = e.target.closest('.slider__arrow');
        if (arrowBtn) {
            const sliderId = arrowBtn.dataset.slider;
            const direction = parseInt(arrowBtn.dataset.direction, 10);
            changeSlide(sliderId, direction);
        }

        const dotEl = e.target.closest('.slider__dot');
        if (dotEl) {
            const sliderId = dotEl.dataset.slider;
            const index = parseInt(dotEl.dataset.index, 10);
            goToSlide(sliderId, index);
        }
    });

    const swipeThreshold = 50;
    document.querySelectorAll('.slider__container').forEach(container => {
        const sliderEl = container.querySelector('.slider__track');
        if (!sliderEl || !sliderEl.id) return;
        let touchStartX = 0;
        container.addEventListener('touchstart', function(e) {
            touchStartX = e.changedTouches ? e.changedTouches[0].clientX : e.touches[0].clientX;
        }, { passive: true });
        container.addEventListener('touchend', function(e) {
            const endTouch = e.changedTouches && e.changedTouches[0];
            if (!endTouch) return;
            const touchEndX = endTouch.clientX;
            const diff = touchStartX - touchEndX;
            if (Math.abs(diff) < swipeThreshold) return;
            container.dataset.swiped = '1';
            window.setTimeout(function () { delete container.dataset.swiped; }, 400);
            changeSlide(sliderEl.id, diff > 0 ? 1 : -1);
        }, { passive: true });
    });

    const lightbox = document.getElementById('portfolioLightbox');
    const lightboxSlides = lightbox && lightbox.querySelector('.lightbox__slides');
    const lightboxCaption = lightbox && lightbox.querySelector('.lightbox__caption');
    const lightboxDots = lightbox && lightbox.querySelector('.lightbox__dots');
    const lightboxClose = lightbox && lightbox.querySelector('.lightbox__close');
    const lightboxPrev = lightbox && lightbox.querySelector('.lightbox__prev');
    const lightboxNext = lightbox && lightbox.querySelector('.lightbox__next');

    if (lightbox && lightboxSlides && lightboxCaption && lightboxDots) {
        let lightboxCurrentIndex = 0;
        let lightboxSlideData = [];

        const lightboxSlider = lightbox.querySelector('.lightbox__slider');
        const lightboxCounter = lightbox.querySelector('.lightbox__counter');
        const dismissThreshold = 100;
        const axisLockThreshold = 10;
        const touchLightboxMq = window.matchMedia('(max-width: 1024px)');
        let lightboxTouchStartX = 0;
        let lightboxTouchStartY = 0;
        let lightboxTouchStartTime = 0;
        let lightboxTouchAxis = null;
        let lightboxTouchScrollsCaption = false;
        let lightboxSuppressClick = false;
        let lightboxScrollY = 0;
        let dismissCloseTimer = null;
        let dismissResetTimer = null;
        let suppressClickTimer = null;
        const backgroundState = new Map();

        function setBackgroundInert(isInert) {
            if (isInert) {
                Array.from(document.body.children).forEach((element) => {
                    if (element === lightbox || /^(SCRIPT|STYLE|LINK)$/.test(element.tagName)) return;
                    backgroundState.set(element, { inert: element.inert, ariaHidden: element.getAttribute('aria-hidden') });
                    element.inert = true;
                    element.setAttribute('aria-hidden', 'true');
                });
            } else {
                backgroundState.forEach((state, element) => {
                    element.inert = state.inert;
                    if (state.ariaHidden === null) element.removeAttribute('aria-hidden');
                    else element.setAttribute('aria-hidden', state.ariaHidden);
                });
                backgroundState.clear();
            }
        }

        function lightboxFocusableElements() {
            return Array.from(lightbox.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
                .filter((element) => !element.closest('[hidden]') && element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
        }

        function loadLightboxImages() {
            const count = lightboxSlideData.length;
            if (!count) return;
            const indexes = new Set([lightboxCurrentIndex, (lightboxCurrentIndex + 1) % count, (lightboxCurrentIndex - 1 + count) % count]);
            Array.from(lightboxSlides.children).forEach((slide, index) => {
                slide.setAttribute('aria-hidden', String(index !== lightboxCurrentIndex));
                const image = slide.querySelector('img');
                if (indexes.has(index) && image && !image.hasAttribute('src')) image.src = image.dataset.src;
            });
        }

        function lockPageScroll() {
            lightboxScrollY = window.scrollY;
            document.documentElement.classList.add('is-lightbox-open');
            document.body.classList.add('is-lightbox-open');
            document.documentElement.style.overflow = 'hidden';
            document.body.style.overflow = 'hidden';
            document.body.style.position = 'fixed';
            document.body.style.top = `-${lightboxScrollY}px`;
            document.body.style.left = '0';
            document.body.style.right = '0';
            document.body.style.width = '100%';
        }

        function unlockPageScroll() {
            // Восстановление позиции не должно запускать глобальную плавную прокрутку.
            const previousScrollBehavior = document.documentElement.style.scrollBehavior;
            document.documentElement.style.scrollBehavior = 'auto';
            document.documentElement.classList.remove('is-lightbox-open');
            document.body.classList.remove('is-lightbox-open');
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
            document.body.style.position = '';
            document.body.style.top = '';
            document.body.style.left = '';
            document.body.style.right = '';
            document.body.style.width = '';
            window.scrollTo({ top: lightboxScrollY, left: 0, behavior: 'instant' });
            document.documentElement.style.scrollBehavior = previousScrollBehavior;
        }

        function isTouchLightboxViewport() {
            return touchLightboxMq.matches;
        }

        function lightboxDismissTargets() {
            return [lightboxSlider, lightboxCaption, lightboxCounter, lightboxPrev, lightboxNext, lightboxDots].filter(Boolean);
        }

        function resetLightboxDismissStyles() {
            lightbox.classList.remove('lightbox--dragging', 'lightbox--dismissing');
            lightbox.style.removeProperty('background-color');
            lightbox.style.removeProperty('--lightbox-dismiss-y');
            lightbox.style.removeProperty('--lightbox-ui-opacity');
            lightboxDismissTargets().forEach(el => {
                el.style.removeProperty('transform');
                el.style.removeProperty('transition');
                el.style.removeProperty('opacity');
            });
        }

        function setLightboxDismissDrag(dy) {
            const progress = Math.min(Math.abs(dy) / 320, 1);
            lightbox.style.setProperty('--lightbox-dismiss-y', `${dy}px`);
            lightbox.style.setProperty('--lightbox-ui-opacity', String(Math.max(0.35, 1 - progress * 0.65)));
            lightbox.style.backgroundColor = `rgba(0, 0, 0, ${0.8 * (1 - progress * 0.85)})`;
        }

        function animateLightboxDismissSnapBack() {
            lightbox.classList.remove('lightbox--dragging');
            lightbox.style.removeProperty('background-color');
            lightbox.style.setProperty('--lightbox-dismiss-y', '0px');
            lightbox.style.setProperty('--lightbox-ui-opacity', '1');
            lightboxDismissTargets().forEach(el => {
                el.style.transition = 'transform 0.25s ease, opacity 0.25s ease';
            });
            clearTimeout(dismissResetTimer);
            dismissResetTimer = window.setTimeout(resetLightboxDismissStyles, 260);
        }

        function animateLightboxDismissClose(dy) {
            lightboxSuppressClick = true;
            const offScreen = dy >= 0 ? window.innerHeight : -window.innerHeight;
            lightbox.classList.remove('lightbox--dragging');
            lightbox.classList.add('lightbox--dismissing');
            lightbox.style.setProperty('--lightbox-dismiss-y', `${offScreen}px`);
            lightbox.style.setProperty('--lightbox-ui-opacity', '0');
            lightbox.style.backgroundColor = 'rgba(0, 0, 0, 0)';
            lightboxDismissTargets().forEach(el => {
                el.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
            });
            clearTimeout(dismissCloseTimer);
            dismissCloseTimer = window.setTimeout(() => {
                closeLightbox();
                resetLightboxDismissStyles();
            }, 230);
        }

        let lightboxReturnFocus = null;

        function showLightbox(data, currentIndex) {
            if (!data.length) return;
            clearTimeout(dismissCloseTimer);
            clearTimeout(dismissResetTimer);
            clearTimeout(suppressClickTimer);
            lightboxSuppressClick = false;
            lightboxSlideData = data;
            lightboxSlides.replaceChildren(...lightboxSlideData.map((data) => {
                const slide = document.createElement('div');
                slide.className = 'lightbox__slide';
                const image = document.createElement('img');
                image.dataset.src = data.src;
                image.alt = data.alt || data.title || '';
                image.decoding = 'async';
                if (data.width > 0 && data.height > 0) {
                    image.style.setProperty('--lightbox-image-ratio', data.width / data.height);
                    image.style.setProperty('--lightbox-image-limit', (data.width * 2) + 'px');
                }
                image.addEventListener('load', () => {
                    if (image.naturalWidth && image.naturalHeight) {
                        image.style.setProperty('--lightbox-image-ratio', image.naturalWidth / image.naturalHeight);
                        image.style.setProperty('--lightbox-image-limit', (image.naturalWidth * 2) + 'px');
                    }
                }, { once: true });
                slide.appendChild(image);
                return slide;
            }));
            const lbN = lightboxSlideData.length;
            const start = Math.max(0, Math.min(currentIndex, lbN - 1));
            lightboxDots.innerHTML = lightboxSlideData.map((_, i) =>
                `<button type="button" class="lightbox__dot${i === start ? ' lightbox__dot--active' : ''}" data-index="${i}"${i === start ? ' aria-current="true"' : ''} aria-label="Слайд ${i + 1} из ${lbN}"></button>`
            ).join('');
            lightboxCurrentIndex = start;
            loadLightboxImages();
            lightboxSlides.style.transform = `translateX(-${start * 100}%)`;
            updateLightboxCaption();
            const singleSlide = lightboxSlideData.length <= 1;
            if (lightboxPrev) lightboxPrev.hidden = singleSlide;
            if (lightboxNext) lightboxNext.hidden = singleSlide;
            lightboxDots.hidden = singleSlide || lbN > 12;
            const lightboxCounter = lightbox.querySelector('.lightbox__counter');
            if (lightboxCounter) {
                lightboxCounter.hidden = lbN <= 1;
                lightboxCounter.textContent = (start + 1) + ' из ' + lbN;
            }
            lightbox.classList.toggle('lightbox--single', singleSlide);
            lightbox.removeAttribute('hidden');
            lightbox.setAttribute('data-open', 'true');
            lockPageScroll();
            resetLightboxDismissStyles();
            if (lightboxClose) lightboxClose.focus({ preventScroll: true });
            setBackgroundInert(true);
        }

        function openLightbox(sliderEl) {
            const slides = sliderEl.querySelectorAll('.slider__slide');
            const currentIndex = parseInt(sliderEl.dataset.currentIndex || 0, 10);
            const data = Array.from(slides).map(slide => {
                const img = slide.querySelector('img');
                return {
                    src: img ? img.getAttribute('src') || img.src : '',
                    alt: img ? img.alt : '',
                    width: img ? Number(img.getAttribute('width')) : 0,
                    height: img ? Number(img.getAttribute('height')) : 0,
                    title: slide.getAttribute('data-title') || '',
                    desc: slide.getAttribute('data-desc') || ''
                };
            });
            lightboxReturnFocus = sliderEl.id === 'galleryTrack' ? document.getElementById('galleryOpen') : document.activeElement;
            showLightbox(data, currentIndex);
        }

        function updateLightboxCaption() {
            const d = lightboxSlideData[lightboxCurrentIndex];
            if (!d) return;
            lightboxCaption.replaceChildren();
            if (d.title) {
                const title = document.createElement('h3');
                title.textContent = d.title;
                lightboxCaption.appendChild(title);
            }
            if (d.desc) {
                const description = document.createElement('p');
                description.textContent = d.desc;
                lightboxCaption.appendChild(description);
            }
            lightboxCaption.scrollTop = 0;
        }

        function closeLightbox() {
            if (lightbox.getAttribute('data-open') !== 'true') return;
            clearTimeout(dismissCloseTimer);
            clearTimeout(dismissResetTimer);
            clearTimeout(suppressClickTimer);
            lightbox.setAttribute('data-open', 'false');
            lightbox.setAttribute('hidden', '');
            lightbox.classList.remove('lightbox--single');
            unlockPageScroll();
            resetLightboxDismissStyles();
            setBackgroundInert(false);
            if (lightboxReturnFocus && lightboxReturnFocus.isConnected) {
                lightboxReturnFocus.focus({ preventScroll: true });
            }
            suppressClickTimer = window.setTimeout(() => {
                lightboxSuppressClick = false;
            }, 320);
        }

        function lightboxGoTo(index) {
            const n = lightboxSlideData.length;
            if (n === 0) return;
            lightboxCurrentIndex = ((index % n) + n) % n;
            loadLightboxImages();
            lightboxSlides.style.transform = `translateX(-${lightboxCurrentIndex * 100}%)`;
            lightboxDots.querySelectorAll('.lightbox__dot').forEach((dot, i) => {
                dot.classList.toggle('lightbox__dot--active', i === lightboxCurrentIndex);
                if (i === lightboxCurrentIndex) dot.setAttribute('aria-current', 'true');
                else dot.removeAttribute('aria-current');
            });
            updateLightboxCaption();
            const lightboxCounter = lightbox.querySelector('.lightbox__counter');
            if (lightboxCounter) {
                lightboxCounter.hidden = n <= 1;
                lightboxCounter.textContent = (lightboxCurrentIndex + 1) + ' из ' + n;
            }
        }

        document.querySelectorAll('[data-lightbox]').forEach(group => {
            const triggers = Array.from(group.querySelectorAll('[data-full]'));
            triggers.forEach((trigger, index) => {
                trigger.addEventListener('click', () => {
                    const visible = triggers.filter((el) => !el.classList.contains('is-hidden'));
                    const data = visible.map(el => {
                        const img = el.querySelector('img');
                        return {
                            src: el.getAttribute('data-full') || '',
                            alt: img ? img.alt : '',
                            title: el.getAttribute('data-title') || '',
                            desc: el.getAttribute('data-desc') || ''
                        };
                    });
                    lightboxReturnFocus = trigger;
                    showLightbox(data, Math.max(0, visible.indexOf(trigger)));
                });
            });
        });

        document.querySelectorAll('.gallery .slider__container').forEach(container => {
            const sliderEl = container.querySelector('.slider__track');
            if (!sliderEl) return;
            container.addEventListener('click', function(e) {
                if (container.dataset.swiped === '1') return;
                if (e.target.closest('.slider__arrow') || e.target.closest('.slider__dot')) return;
                if (e.target.closest('.slider__slide') || e.target.closest('#galleryOpen')) {
                    e.preventDefault();
                    openLightbox(sliderEl);
                }
            });
        });

        if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
        if (lightboxPrev) lightboxPrev.addEventListener('click', (e) => { e.stopPropagation(); lightboxGoTo(lightboxCurrentIndex - 1); });
        if (lightboxNext) lightboxNext.addEventListener('click', (e) => { e.stopPropagation(); lightboxGoTo(lightboxCurrentIndex + 1); });
        lightbox.addEventListener('click', function(e) {
            if (lightboxSuppressClick) return;
            if (e.target === lightbox) return closeLightbox();
            if (!e.target.closest('.lightbox__slide img') && !e.target.closest('button') && !e.target.closest('.lightbox__caption')) closeLightbox();
        });
        document.addEventListener('keydown', function(e) {
            if (lightbox.getAttribute('data-open') !== 'true') return;
            if (e.key === 'Tab') {
                const elements = lightboxFocusableElements();
                const first = elements[0];
                const last = elements[elements.length - 1];
                if (!first) {
                    e.preventDefault();
                    return;
                }
                if (e.shiftKey && (document.activeElement === first || !lightbox.contains(document.activeElement))) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && (document.activeElement === last || !lightbox.contains(document.activeElement))) {
                    e.preventDefault();
                    first.focus();
                }
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeLightbox();
                return;
            }
            if (lightboxSlideData.length <= 1) return;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                lightboxGoTo(lightboxCurrentIndex + (e.key === 'ArrowRight' ? 1 : -1));
            }
        });
        document.addEventListener('focusin', (e) => {
            if (lightbox.getAttribute('data-open') === 'true' && !lightbox.contains(e.target) && lightboxClose) {
                lightboxClose.focus({ preventScroll: true });
            }
        });
        lightboxDots.addEventListener('click', function(e) {
            const dot = e.target.closest('.lightbox__dot');
            if (dot) lightboxGoTo(parseInt(dot.dataset.index, 10));
        });

        lightbox.addEventListener('touchstart', function(e) {
            if (lightbox.getAttribute('data-open') !== 'true' || !e.touches[0]) return;
            lightboxTouchStartX = e.touches[0].clientX;
            lightboxTouchStartY = e.touches[0].clientY;
            lightboxTouchStartTime = Date.now();
            lightboxTouchAxis = null;
            lightboxTouchScrollsCaption = Boolean(e.target.closest('.lightbox__caption') && lightboxCaption.scrollHeight > lightboxCaption.clientHeight + 1);
            if (lightboxTouchScrollsCaption) return;
            if (isTouchLightboxViewport()) {
                lightbox.classList.add('lightbox--dragging');
            }
        }, { passive: true });

        lightbox.addEventListener('touchmove', function(e) {
            if (lightbox.getAttribute('data-open') !== 'true' || !e.touches[0]) return;

            if (lightboxTouchScrollsCaption) return;

            e.preventDefault();

            if (!isTouchLightboxViewport()) return;

            const dx = e.touches[0].clientX - lightboxTouchStartX;
            const dy = e.touches[0].clientY - lightboxTouchStartY;

            if (!lightboxTouchAxis) {
                if (Math.abs(dx) < axisLockThreshold && Math.abs(dy) < axisLockThreshold) return;
                lightboxTouchAxis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
            }

            if (lightboxTouchAxis === 'y') {
                setLightboxDismissDrag(dy);
            }
        }, { passive: false });

        lightbox.addEventListener('touchend', function(e) {
            if (lightbox.getAttribute('data-open') !== 'true' || !e.changedTouches[0]) return;
            if (lightboxTouchScrollsCaption) {
                lightboxTouchScrollsCaption = false;
                return;
            }
            const touch = e.changedTouches[0];
            const dx = touch.clientX - lightboxTouchStartX;
            const dy = touch.clientY - lightboxTouchStartY;
            const elapsed = Math.max(Date.now() - lightboxTouchStartTime, 1);

            if (isTouchLightboxViewport() && lightboxTouchAxis === 'y') {
                const velocity = Math.abs(dy) / elapsed;
                if (Math.abs(dy) > dismissThreshold || velocity > 0.6) {
                    animateLightboxDismissClose(dy);
                } else {
                    animateLightboxDismissSnapBack();
                }
                lightboxTouchAxis = null;
                return;
            }

            lightbox.classList.remove('lightbox--dragging');

            if (lightboxSlideData.length <= 1) {
                lightboxTouchAxis = null;
                return;
            }

            if (!lightboxTouchAxis) {
                if (Math.abs(dx) < axisLockThreshold && Math.abs(dy) < axisLockThreshold) {
                    lightboxTouchAxis = null;
                    return;
                }
                lightboxTouchAxis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
            }

            if (lightboxTouchAxis === 'x' && Math.abs(dx) > swipeThreshold) {
                lightboxGoTo(lightboxCurrentIndex + (dx < 0 ? 1 : -1));
            }

            lightboxTouchAxis = null;
        }, { passive: true });

        lightbox.addEventListener('touchcancel', function() {
            if (lightbox.getAttribute('data-open') !== 'true') return;
            if (isTouchLightboxViewport() && lightboxTouchAxis === 'y') {
                animateLightboxDismissSnapBack();
            } else {
                lightbox.classList.remove('lightbox--dragging');
            }
            lightboxTouchAxis = null;
        }, { passive: true });
    }

    const sections = document.querySelectorAll('section[id]');
    const navLinkEls = document.querySelectorAll('.site-header__list a[href^="#"]');

    function highlightNav() {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (window.pageYOffset >= sectionTop - 200) {
                current = section.getAttribute('id');
            }
        });

        navLinkEls.forEach(link => {
            link.classList.remove('site-header__link--active', 'site-header__cta--active');
            if (link.getAttribute('href') === '#' + current) {
                if (link.classList.contains('site-header__cta')) {
                    link.classList.add('site-header__cta--active');
                } else {
                    link.classList.add('site-header__link--active');
                }
            }
        });
    }

    window.addEventListener('scroll', highlightNav);
    highlightNav();

});

document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const lightbox = document.getElementById('portfolioLightbox');
    if (lightbox && lightbox.getAttribute('data-open') === 'true') return;
    const gallery = document.getElementById('gallery');
    const track = document.getElementById('galleryTrack');
    if (!gallery || !track) return;
    const active = document.activeElement;
    const tag = active && active.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const focusInside = gallery.contains(active);
    if (!focusInside) return;
    e.preventDefault();
    changeSlide('galleryTrack', e.key === 'ArrowRight' ? 1 : -1);
    if (active && active.classList.contains('slider__dot')) {
        const index = Number(track.dataset.currentIndex || 0);
        const dot = sliderDotsFor('galleryTrack')[index];
        if (dot) dot.focus({ preventScroll: true });
    }
});

// Кнопка «Наверх»
(function() {
    const backToTop = document.getElementById('backToTop');
    if (!backToTop) return;
    const scrollThreshold = 400;
    function toggleVisibility() {
        if (window.pageYOffset > scrollThreshold) {
            backToTop.classList.add('visible');
        } else {
            backToTop.classList.remove('visible');
        }
    }
    window.addEventListener('scroll', toggleVisibility, { passive: true });
    toggleVisibility();
})();
