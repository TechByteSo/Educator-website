// Нативное раскрытие сохраняется без JavaScript; здесь добавляется плавный переход.
document.addEventListener('DOMContentLoaded', function () {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const accordions = Array.from(document.querySelectorAll('details.materials__cat, details.faq__item'));
    const states = new Map();

    function finish(details, state) {
        details.open = state.expanded;
        state.panel.inert = !state.expanded;
        state.summary.setAttribute('aria-expanded', String(state.expanded));
        if (state.animation) state.animation.cancel();
        state.animation = null;
        details.style.overflow = '';
    }

    function setExpanded(details, expanded) {
        const state = states.get(details);
        const startHeight = details.getBoundingClientRect().height;
        if (state.animation) state.animation.cancel();
        state.expanded = expanded;
        state.summary.setAttribute('aria-expanded', String(expanded));
        details.dataset.expanded = String(expanded);
        if (!expanded && state.panel.contains(document.activeElement)) {
            state.summary.focus({ preventScroll: true });
        }
        state.panel.inert = !expanded;

        if (reducedMotion.matches || !details.animate) {
            finish(details, state);
            return;
        }
        // Пока идёт закрытие, содержимое должно оставаться отрисованным.
        details.open = true;
        const styles = getComputedStyle(details);
        const closedHeight = state.summary.getBoundingClientRect().height
            + parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom)
            + parseFloat(styles.borderTopWidth) + parseFloat(styles.borderBottomWidth);
        const endHeight = expanded ? details.getBoundingClientRect().height : closedHeight;
        details.style.overflow = 'hidden';
        const animation = details.animate([
            { height: startHeight + 'px' },
            { height: endHeight + 'px' }
        ], { duration: 230, easing: 'ease-out', fill: 'forwards' });
        state.animation = animation;
        animation.finished.then(() => {
            if (state.animation === animation) finish(details, state);
        }).catch(() => {}); // Повторное нажатие отменяет предыдущий переход.
    }

    accordions.forEach((details) => {
        const summary = details.querySelector('summary');
        const panel = details.querySelector('.materials__panel, .faq__answer');
        if (!summary || !panel) return;
        // Управляем группой сами, чтобы анимировать закрытие предыдущего FAQ.
        details.removeAttribute('name');
        const state = { summary, panel, expanded: details.open, animation: null };
        states.set(details, state);
        panel.inert = !details.open;
        summary.setAttribute('aria-expanded', String(details.open));
        details.dataset.expanded = String(details.open);
        summary.addEventListener('click', (event) => {
            event.preventDefault();
            const expanded = !state.expanded;
            if (expanded && details.classList.contains('faq__item')) {
                accordions.forEach((other) => {
                    if (other !== details && other.classList.contains('faq__item') && states.get(other)?.expanded) {
                        setExpanded(other, false);
                    }
                });
            }
            setExpanded(details, expanded);
        });
    });

    function settleAnimations() {
        states.forEach((state, details) => {
            if (state.animation) finish(details, state);
        });
    }
    window.addEventListener('resize', settleAnimations, { passive: true });
    reducedMotion.addEventListener('change', settleAnimations);
});
