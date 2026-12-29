import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { getVisibleMobileNavItems, openItemIndex } from '../../config/navigation.js';
import { watchKeyboard } from '../../lib/keyboard.js';

/** The bar with its dip, drawn far enough to both sides to fill the screen wherever the dip is. */
const BAR = 'M-1100 0H0C18 0 26 8 33 19C40 31 48 38 61 38C74 38 82 31 89 19C96 8 104 0 122 0H1222V160H-1100Z';

const SLIDE = { duration: 480, easing: 'cubic-bezier(0.4, 0, 0.15, 1)' };
const SNAP = { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' };
/** When the circle is lowest, behind the bar */
const SUNK = 0.42;
const UP = 'translateY(0px) scale(1)';
const DRAG_START = 8;
/** How quickly the circle catches up with the finger, in milliseconds */
const DRAG_LAG = 35;

type Move = 'jump' | 'slide' | 'snap';

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Starts an animation from wherever the element is now, so that one can take over from another halfway. */
function animate(
  element: HTMLElement,
  property: 'transform' | 'opacity',
  rest: string,
  frames: (now: string) => Keyframe[],
  options?: KeyframeAnimationOptions
) {
  const now = getComputedStyle(element)[property];
  element.getAnimations().forEach((animation) => animation.cancel());
  element.style[property] = rest;
  if (options) element.animate(frames(now), options);
}

/**
 * The phone's main navigation. A single dip and a single circle slide to the open tab, or follow a finger
 * along the bar. They are moved outside React, with transform and opacity only.
 */
export const BottomNav: React.FC = () => {
  const { user } = useAuth();
  const { t, direction } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const items = getVisibleMobileNavItems(user?.roles ?? []);
  const itemKey = items.map((item) => item.id).join();
  const sign = direction === 'rtl' ? -1 : 1;

  // The address bar is ahead of useLocation while a page's code is still loading
  const [path, setPath] = useState(() => window.location.pathname);
  const open = openItemIndex(items, path);
  /** The tab under the finger, while dragging */
  const [near, setNear] = useState<number | null>(null);
  const lit = near ?? open;

  const track = useRef<HTMLUListElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const circle = useRef<HTMLDivElement>(null);
  /** Where the circle is, or is on its way to */
  const placed = useRef<number | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; active: boolean; target: number; near: number; frame: number } | null>(null);
  const justDragged = useRef(false);

  const place = useCallback(
    (index: number, move: Move) => {
      if (!slider.current || !circle.current) return;
      const how = prefersStill() ? 'jump' : move;
      placed.current = index;

      const x = index < 0 ? `translateX(calc(${sign} * (-50vw - 64px)))` : `translateX(${sign * index * 100}%)`;
      const across = { jump: undefined, slide: SLIDE, snap: SNAP }[how];
      const upAndDown = { jump: undefined, slide: { duration: SLIDE.duration }, snap: SNAP }[how];
      animate(slider.current, 'transform', x, (now) => [{ transform: now }, { transform: x }], across);
      animate(
        circle.current,
        'transform',
        UP,
        (now) =>
          how === 'snap'
            ? [{ transform: now }, { transform: UP }]
            : [
                { transform: now, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)' },
                { transform: 'translateY(60px) scale(0.8)', offset: SUNK, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
                { transform: 'translateY(-4px) scale(1.03)', offset: 0.82, easing: 'ease-in-out' },
                { transform: UP },
              ],
        upAndDown
      );
      if (index < 0) return;
      // Every icon is in the circle already, so the swap cannot come late while the new page is being drawn
      Array.from(circle.current.children).forEach((icon, i) => {
        const opacity = i === index ? '1' : '0';
        animate(
          icon as HTMLElement,
          'opacity',
          opacity,
          (now) => [{ opacity: now, easing: 'step-end' }, { opacity, offset: SUNK }, { opacity }],
          how === 'slide' ? { duration: SLIDE.duration } : undefined
        );
      });
    },
    [sign]
  );

  /** Goes to the tab of the page that is really open: a page with unsaved changes can refuse to close. */
  const settle = useCallback(() => {
    const pathname = window.location.pathname;
    setPath(pathname);
    const index = openItemIndex(items, pathname);
    if (index !== placed.current && !drag.current?.active) place(index, 'slide');
  }, [itemKey, place]);

  // Other tabs or another direction: there is nothing to slide from
  useLayoutEffect(() => {
    place(openItemIndex(items, window.location.pathname), 'jump');
  }, [itemKey, place]);

  useEffect(settle, [location.pathname, settle]);
  useEffect(watchKeyboard, []);
  useEffect(() => () => cancelAnimationFrame(drag.current?.frame ?? 0), []);

  const settleSoon = () => window.setTimeout(settle);

  /** How far along the bar a point is, counted in tabs from the first one's middle. */
  const tabAt = (clientX: number) => {
    const box = track.current!.getBoundingClientRect();
    const fromStart = sign > 0 ? clientX - box.left : box.right - clientX;
    return Math.min(Math.max((fromStart / box.width) * items.length - 0.5, 0), items.length - 1);
  };

  const showNear = (index: number) => {
    setNear(index);
    Array.from(circle.current!.children).forEach((icon, i) => animate(icon as HTMLElement, 'opacity', i === index ? '1' : '0', () => []));
  };

  const follow = () => {
    const element = slider.current!;
    const width = element.offsetWidth;
    // Taking over from a slide that is still running
    let at = (new DOMMatrix(getComputedStyle(element).transform).m41 / width) * sign;
    element.getAnimations().forEach((animation) => animation.cancel());
    animate(circle.current!, 'transform', UP, (now) => [{ transform: now }, { transform: UP }], prefersStill() ? undefined : { duration: 120 });
    const catchUp = prefersStill() ? 0 : DRAG_LAG;
    let last = performance.now();
    const step = (time: number) => {
      const state = drag.current;
      if (!state?.active) return;
      const passed = Math.max(time - last, 0);
      last = time;
      at += (state.target - at) * (catchUp ? 1 - Math.exp(-passed / catchUp) : 1);
      element.style.transform = `translateX(${sign * at * width}px)`;
      state.frame = requestAnimationFrame(step);
    };
    element.style.transform = `translateX(${sign * at * width}px)`;
    drag.current!.frame = requestAnimationFrame(step);
  };

  const onPointerDown = (event: React.PointerEvent) => {
    justDragged.current = false;
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false, target: 0, near: -1, frame: 0 };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.id) return;
    if (!state.active) {
      const across = Math.abs(event.clientX - state.x);
      if (across < DRAG_START || across < Math.abs(event.clientY - state.y)) return;
      state.active = true;
      event.currentTarget.setPointerCapture(state.id);
      follow();
    }
    state.target = tabAt(event.clientX);
    const nearest = Math.round(state.target);
    if (nearest !== state.near) {
      state.near = nearest;
      showNear(nearest);
    }
  };

  const endDrag = (event: React.PointerEvent, cancelled: boolean) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.id) return;
    drag.current = null;
    if (!state.active) return;
    cancelAnimationFrame(state.frame);
    setNear(null);
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 100); // On a touch screen no click follows
    const current = openItemIndex(items, window.location.pathname);
    const chosen = cancelled ? current : state.near;
    place(chosen, 'snap');
    if (chosen !== current) navigate(items[chosen].href);
    settleSoon();
  };

  return (
    <nav aria-label={t('nav.main')} className="bottom-nav flag no-print fixed inset-x-0 bottom-0 z-30 h-[var(--nav-height)] lg:hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 bottom-0 overflow-hidden">
        <div className="absolute inset-x-0 top-8 h-10 bg-page" />
        <div className="relative mx-auto mt-8 max-w-xl">
          <div ref={slider} className="absolute start-0 top-0 will-change-transform" style={{ width: `${100 / items.length}%` }}>
            <div
              ref={circle}
              className="absolute -top-[23px] left-[calc(50%-23px)] h-[46px] w-[46px] rounded-full bg-flag-red will-change-transform"
            >
              {items.map((item) => (
                <span key={item.id} className="absolute inset-0 flex items-center justify-center">
                  <item.icon className="h-6 w-6" />
                </span>
              ))}
            </div>
            <svg width="122" height="160" className="absolute left-[calc(50%-61px)] top-0 max-w-none overflow-visible">
              {/* The outline keeps the bar apart from green parts of a page */}
              <path d={BAR} fill="var(--flag-bd)" stroke="var(--page)" strokeWidth="3" />
            </svg>
          </div>
        </div>
      </div>
      <ul
        ref={track}
        className="relative mx-auto flex max-w-xl touch-pan-y"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endDrag(event, false)}
        onPointerCancel={(event) => endDrag(event, true)}
        onLostPointerCapture={(event) => endDrag(event, true)}
        onClickCapture={(event) => {
          // Letting go of a drag is not also a tap
          if (!justDragged.current) return;
          justDragged.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {items.map((item, index) => (
          <li key={item.id} className="min-w-0 flex-1 basis-0">
            <Link
              to={item.href}
              draggable={false}
              aria-current={index === open ? 'page' : undefined}
              data-lit={index === lit || undefined}
              className="nav-tab"
              onClick={settleSoon}
            >
              <item.icon className="nav-tab-icon" aria-hidden />
              <span className="nav-tab-label">{t(item.labelKey)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
