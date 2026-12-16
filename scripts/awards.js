document.addEventListener('DOMContentLoaded', function () {
    const grid = document.getElementById('awardsGrid');
    const toggle = document.getElementById('awardsMore');
    const status = document.getElementById('awardsStatus');
    if (!grid || !toggle || !status) return;
    const filters = Array.from(document.querySelectorAll('.awards__filter'));
    const cards = Array.from(grid.querySelectorAll('.awards__card'));
    const mobile = window.matchMedia('(max-width: 767px)');
    const compact = window.matchMedia('(max-width: 1024px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const expandedFilters = new Set();
    let selected = 'all';
    let transition = null;
    const cardTransitions = new Set();

    function stopTransition() {
        if (transition) transition.cancel();
        transition = null;
        cardTransitions.forEach((animation) => animation.cancel());
        cardTransitions.clear();
    }

    function render() {
        const limit = mobile.matches ? 4 : 6;
        const matching = cards.filter((card) => selected === 'all' || card.dataset.type === selected);
        const expandable = compact.matches && matching.length > limit;
        const expanded = expandedFilters.has(selected);
        cards.forEach((card) => {
            const index = matching.indexOf(card);
            card.classList.toggle('is-hidden', index < 0);
            card.hidden = index >= 0 && expandable && !expanded && index >= limit;
        });
        toggle.hidden = !expandable;
        toggle.setAttribute('aria-expanded', String(expanded && expandable));
        toggle.textContent = expanded ? 'Свернуть' : 'Показать всё — ещё ' + (matching.length - limit);
        const visible = expandable && !expanded ? limit : matching.length;
        status.textContent = 'Показано ' + visible + ' из ' + matching.length;
    }

    filters.forEach((button) => {
        button.addEventListener('click', () => {
            if (button.dataset.filter === selected) return;
            stopTransition();
            selected = button.dataset.filter;
            filters.forEach((other) => {
                const active = other === button;
                other.classList.toggle('is-active', active);
                other.setAttribute('aria-pressed', String(active));
            });
            render();
            if (!reducedMotion.matches && grid.animate) {
                transition = grid.animate([{ opacity: 0.4 }, { opacity: 1 }], {
                    duration: 160, easing: 'ease-out'
                });
                const current = transition;
                current.finished.then(() => {
                    if (transition === current) transition = null;
                }).catch(() => {});
            }
        });
    });

    // Завершаем раскрытие до блокировки страницы просмотрщиком изображения.
    grid.addEventListener('click', (event) => {
        if (event.target.closest('.awards__card')) {
            stopTransition();
            render();
        }
    }, true);

    toggle.addEventListener('click', () => {
        const startHeight = grid.getBoundingClientRect().height;
        const buttonTop = toggle.getBoundingClientRect().top;
        const scrollAtStart = window.scrollY;
        const collapsing = expandedFilters.has(selected);
        const revealing = collapsing ? [] : cards.filter((card) => card.hidden && !card.classList.contains('is-hidden'));
        stopTransition();
        if (collapsing) expandedFilters.delete(selected);
        else expandedFilters.add(selected);
        render();
        const endHeight = grid.getBoundingClientRect().height;
        function settlePosition() {
            // При сворачивании кнопка остаётся около прежней позиции на экране.
            // Не перехватываем прокрутку, если пользователь уже перешёл к другому месту.
            if (collapsing && document.activeElement === toggle && !toggle.hidden
                && Math.abs(window.scrollY - scrollAtStart) < 2) {
                window.scrollTo({
                    top: window.scrollY + toggle.getBoundingClientRect().top - buttonTop,
                    behavior: 'instant'
                });
            }
        }
        if (reducedMotion.matches || !grid.animate) {
            settlePosition();
            return;
        }
        transition = grid.animate([
            { height: startHeight + 'px', overflow: 'hidden' },
            { height: endHeight + 'px', overflow: 'hidden' }
        ], { duration: 440, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
        // Сама высота длинной сетки меняется ниже экрана: появление карточек делает раскрытие заметным.
        revealing.forEach((card, index) => {
            const animation = card.animate([
                { opacity: 0, transform: 'translateY(14px)' },
                { opacity: 1, transform: 'translateY(0)' }
            ], {
                duration: 280, delay: Math.min(index, 4) * 40,
                easing: 'ease-out', fill: 'backwards'
            });
            cardTransitions.add(animation);
            animation.finished.then(() => cardTransitions.delete(animation)).catch(() => {});
        });
        const current = transition;
        current.finished.then(() => {
            if (transition !== current) return;
            current.cancel();
            transition = null;
            settlePosition();
        }).catch(() => {});
    });

    function syncLayout() {
        stopTransition();
        render();
    }
    mobile.addEventListener('change', syncLayout);
    compact.addEventListener('change', syncLayout);
    reducedMotion.addEventListener('change', syncLayout);
    render();
});
