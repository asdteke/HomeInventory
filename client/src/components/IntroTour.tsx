import { useState, useEffect } from 'react';
import { ACTIONS, Joyride, STATUS, EVENTS, EventData, Step } from 'react-joyride';
import { useTranslation } from 'react-i18next';

const INTRO_TOUR_BOOT_FLAG = '__homeInventoryIntroBooted';
const INTRO_TOUR_OPT_IN_KEY = 'enableIntroTour';

/** Her adımın gösterebileceği hedefler; ekranda olmayan hedefin adımı tura hiç girmez. */
const STEP_TARGETS = [
    { key: 'inventory', selector: '#intro-inventory, [data-shell-link="/items"], .shell-tab[href="/items"]' },
    { key: 'house_key', selector: '#intro-house-key' },
    { key: 'categories', selector: '#intro-categories' }
];

function findVisible(selector: string) {
    return Array.from(document.querySelectorAll<HTMLElement>(selector)).find((element) => element.getClientRects().length > 0);
}

export default function IntroTour() {
    const { t } = useTranslation();
    const [run, setRun] = useState(false);
    const [stepIndex, setStepIndex] = useState(0);
    const [targets, setTargets] = useState<{ key: string; element: HTMLElement }[]>([]);
    const [reduceMotion, setReduceMotion] = useState(() => (
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ));

    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        const handleMotionPreference = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
        mediaQuery.addEventListener('change', handleMotionPreference);
        return () => mediaQuery.removeEventListener('change', handleMotionPreference);
    }, []);

    useEffect(() => {
        const autoStartEnabled = localStorage.getItem(INTRO_TOUR_OPT_IN_KEY) === 'true';
        if (!autoStartEnabled) {
            return;
        }

        // Check if user has seen the tour
        const hasSeenTour = localStorage.getItem('hasSeenIntroTour');
        if (!hasSeenTour && !(window as any)[INTRO_TOUR_BOOT_FLAG]) {
            (window as any)[INTRO_TOUR_BOOT_FLAG] = true;
            // Longer delay to ensure page fully renders and sidebar is visible
            const timer = setTimeout(() => {
                const present = STEP_TARGETS.flatMap(({ key, selector }) => {
                    const element = findVisible(selector);
                    return element ? [{ key, element }] : [];
                });
                if (!present.length) return;
                setTargets(present);
                setRun(true);
            }, 1500);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleJoyrideEvent = (data: EventData) => {
        const { action, status, type, index } = data;

        // Handle step changes
        if (type === EVENTS.STEP_AFTER) {
            setStepIndex(action === ACTIONS.PREV ? index - 1 : index + 1);
        }

        // Handle tour completion
        if (action === ACTIONS.CLOSE || [STATUS.FINISHED, STATUS.SKIPPED].includes(status as any)) {
            localStorage.setItem('hasSeenIntroTour', 'true');
            setRun(false);
            setStepIndex(0);
        }

        // Handle errors (like target not found)
        if (type === EVENTS.ERROR) {
            // Skip to next step if target not found
            setStepIndex(index + 1);
        }
    };

    const steps: Step[] = targets.map(({ key, element }) => ({
        target: element,
        title: t(`intro.${key}.title`),
        content: t(`intro.${key}.content`),
        skipBeacon: true,
        placement: 'auto',
        blockTargetInteraction: false,
    }));

    const joyrideStyles = {
        tooltip: {
            borderRadius: 24,
            padding: 20,
            backgroundColor: 'var(--hi-bg-elevated)',
            color: 'var(--hi-text)',
            boxShadow: 'var(--hi-shadow)',
            transition: reduceMotion ? 'none' : undefined,
        },
        tooltipContainer: { textAlign: 'start' as const },
        tooltipTitle: { fontSize: 18, fontWeight: 700, margin: 0 },
        tooltipContent: { padding: '6px 0 0', fontSize: 15, color: 'var(--hi-text-soft)' },
        tooltipFooter: { marginTop: 18 },
        buttonPrimary: {
            minHeight: 42,
            padding: '0 18px',
            borderRadius: 21,
            backgroundColor: 'var(--hi-ink)',
            color: 'var(--hi-on-ink)',
            fontSize: 15,
            fontWeight: 600,
        },
        buttonBack: { color: 'var(--hi-text-soft)', fontSize: 15, fontWeight: 600 },
        buttonSkip: { color: 'var(--hi-text-soft)', fontSize: 15, fontWeight: 600 },
        buttonClose: { color: 'var(--hi-text-soft)' },
        beacon: { display: 'none' },
    };

    return (
        <Joyride
            steps={steps}
            run={run}
            stepIndex={stepIndex}
            continuous
            scrollToFirstStep
            onEvent={handleJoyrideEvent}
            options={{
                primaryColor: 'var(--hi-ink)',
                zIndex: 10000,
                arrowColor: 'var(--hi-bg-elevated)',
                backgroundColor: 'var(--hi-bg-elevated)',
                textColor: 'var(--hi-text)',
                overlayColor: 'var(--scrim)',
                showProgress: targets.length > 1,
                buttons: ['back', 'close', 'primary', 'skip'],
                skipScroll: false,
                spotlightRadius: 14,
            }}
            styles={joyrideStyles}
            locale={{
                back: t('intro.buttons.back'),
                close: t('intro.buttons.close'),
                last: t('intro.buttons.last'),
                next: t('intro.buttons.next'),
                open: t('intro.buttons.open') || 'Aç', // Fallback defaults
                skip: t('intro.buttons.skip'),
            }}
        />
    );
}
