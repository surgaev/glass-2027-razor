'use client'

import { useLanguage } from '@/utils/language'
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { useState, createElement, useEffect, useMemo, useCallback, memo } from 'react';
import type { LucideIcon } from 'lucide-react';

const ANIMATION_DURATION = {
    SIDEBAR: 500,
    TEXT: 300,
    ICON_HOVER: 200,
    COLOR_TRANSITION: 200,
    HOVER_SCALE: 200,
} as const;

const DIMENSIONS = {
    SIDEBAR_EXPANDED: 220,
    SIDEBAR_COLLAPSED: 64,
    ICON_SIZE: 18,
    HEADER_HEIGHT: 64,
} as const;

const ANIMATION_DELAYS = {
    BASE: 0,
    INCREMENT: 50,
    TEXT_BASE: 250,
} as const;

interface NavigationItem {
    name: string;
    href?: string;
    action?: () => void;
    icon: LucideIcon | string;
    isLucide: boolean;
    ariaLabel?: string;
}

const settingsLinks = [
    { name: 'Personal Profile', href: '/settings', icon: '/user.svg' },
    { name: 'Data & privacy', href: '/settings/privacy', icon: '/privacy.svg' },
    { name: 'API usage', href: '/settings/usage', icon: '/credit-card.svg' },
];

interface SidebarProps {
    isCollapsed: boolean;
    onToggle: (collapsed: boolean) => void;
    onSearchClick?: () => void;
}

interface AnimationStyles {
    text: React.CSSProperties;
    sidebarContainer: React.CSSProperties;
    textContainer: React.CSSProperties;
}

const useAnimationStyles = (isCollapsed: boolean) => {
    const [isAnimating, setIsAnimating] = useState(false);

    useEffect(() => {
        setIsAnimating(true);
        const timer = setTimeout(() => setIsAnimating(false), ANIMATION_DURATION.SIDEBAR);
        return () => clearTimeout(timer);
    }, [isCollapsed]);

    const getTextAnimationStyle = useCallback(
        (delay = 0): React.CSSProperties => ({
            willChange: 'opacity',
            transition: `opacity ${ANIMATION_DURATION.TEXT}ms ease-out`,
            transitionDelay: `${delay}ms`,
            opacity: isCollapsed ? 0 : 1,
            pointerEvents: isCollapsed ? 'none' : 'auto',
        }),
        [isCollapsed]
    );

    const sidebarContainerStyle: React.CSSProperties = useMemo(
        () => ({
            willChange: 'width',
            transition: `width ${ANIMATION_DURATION.SIDEBAR}ms cubic-bezier(0.4, 0, 0.2, 1)`,
        }),
        []
    );

    const getTextContainerStyle = useCallback(
        (): React.CSSProperties => ({
            width: isCollapsed ? '0px' : '150px',
            overflow: 'hidden',
            transition: `width ${ANIMATION_DURATION.SIDEBAR}ms cubic-bezier(0.4, 0, 0.2, 1)`,
        }),
        [isCollapsed]
    );

    const getUniformTextStyle = useCallback(
        (): React.CSSProperties => ({
            willChange: 'opacity',
            opacity: isCollapsed ? 0 : 1,
            transition: `opacity 300ms ease ${isCollapsed ? '0ms' : '200ms'}`,
            whiteSpace: 'nowrap' as const,
        }),
        [isCollapsed]
    );

    return {
        isAnimating,
        getTextAnimationStyle,
        sidebarContainerStyle,
        getTextContainerStyle,
        getUniformTextStyle,
    };
};

const IconComponent = memo<{
    icon: LucideIcon | string;
    isLucide: boolean;
    alt: string;
    className?: string;
}>(({ icon, isLucide, alt, className = 'h-[18px] w-[18px] transition-transform duration-200' }) => {
    if (isLucide) {
        return createElement(icon as LucideIcon, { className, 'aria-hidden': true });
    }

    return <Image src={icon as string} alt={alt} width={18} height={18} className={className} loading="lazy" />;
});

IconComponent.displayName = 'IconComponent';

const SidebarComponent = ({ isCollapsed, onToggle, onSearchClick }: SidebarProps) => {
    const { language, t } = useLanguage();
    const pathname = usePathname();

    const { isAnimating, getTextAnimationStyle, sidebarContainerStyle, getTextContainerStyle, getUniformTextStyle } =
        useAnimationStyles(isCollapsed);

    const navigation = useMemo<NavigationItem[]>(
        () => [
            {
                name: 'Search',
                action: onSearchClick,
                icon: '/search.svg',
                isLucide: false,
                ariaLabel: 'Open search',
            },
            {
                name: 'My Activity',
                href: '/activity',
                icon: '/activity.svg',
                isLucide: false,
                ariaLabel: 'View my activity',
            },
            {
                name: 'Prompt presets',
                href: '/personalize',
                icon: '/book.svg',
                isLucide: false,
                ariaLabel: 'Edit instructions for summaries and Ask',
            },
        ],
        [onSearchClick]
    );

    const bottomItems = useMemo(
        () => [
            {
                href: '/support',
                icon: '/credit-card.svg',
                text: 'Support',
                ariaLabel: 'Support',
                external: false,
            },
            {
                href: 'https://github.com/surgaev/glass-2027-razor/releases',
                icon: '/download.svg',
                text: 'Glass releases',
                ariaLabel: 'Glass releases on GitHub (opens in a new tab)',
                external: true,
            },
            ...(language === 'ru' ? [{
                href: 'https://surgaev.ru/razor/',
                icon: '/linkout.svg',
                text: 'Glass website',
                ariaLabel: 'Glass website (opens in a new tab)',
                external: true,
            }] : []),
        ],
        [language]
    );

    const toggleSidebar = useCallback(() => {
        onToggle(!isCollapsed);
    }, [isCollapsed, onToggle]);

    const handleKeyDown = useCallback((event: React.KeyboardEvent, action?: () => void) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            action?.();
        }
    }, []);

    const renderNavigationItem = useCallback(
        (item: NavigationItem, index: number) => {
            const isActive = item.href ? pathname.startsWith(item.href) : false;
            const animationDelay = 0;

            const baseButtonClasses = `
      group flex items-center rounded-[8px] px-[12px] py-[10px] text-[14px] text-[#282828] w-full relative
      transition-colors duration-${ANIMATION_DURATION.COLOR_TRANSITION} ease-out
      focus:outline-none
    `;

            const getStateClasses = (isActive: boolean) =>
                isActive ? 'bg-[#f2f2f2] text-[#282828]' : 'text-[#282828] hover:text-[#282828] hover:bg-[#f7f7f7]';

            if (item.action) {
                return (
                    <li key={item.name}>
                        <button
                            onClick={item.action}
                            onKeyDown={e => handleKeyDown(e, item.action)}
                            className={`${baseButtonClasses} ${getStateClasses(false)}`}
                            title={isCollapsed ? t(item.name) : undefined}
                            aria-label={t(item.ariaLabel || item.name)}
                            style={{ willChange: 'background-color, color' }}
                        >
                            <div className="shrink-0 flex items-center justify-center w-5 h-5">
                                <IconComponent icon={item.icon} isLucide={item.isLucide} alt={`${item.name} icon`} />
                            </div>

                            <div className="ml-[12px] overflow-hidden" style={getTextContainerStyle()}>
                                <span className="block text-left" style={getUniformTextStyle()}>
                                    {t(item.name)}
                                </span>
                            </div>
                        </button>
                    </li>
                );
            }

            return (
                <li key={item.name}>
                    <Link
                        href={item.href || '#'}
                        className={`
                        group flex items-center rounded-[8px] text-[14px] px-[12px] py-[10px] relative
            focus:outline-none
            ${getStateClasses(isActive)}
            transition-colors duration-${ANIMATION_DURATION.COLOR_TRANSITION} ease-out
                        ${isCollapsed ? '' : ''}
                      `}
                        title={isCollapsed ? t(item.name) : undefined}
                        aria-label={t(item.ariaLabel || item.name)}
                        style={{ willChange: 'background-color, color' }}
                    >
                        <div className="shrink-0 flex items-center justify-center w-5 h-5">
                            <IconComponent icon={item.icon} isLucide={item.isLucide} alt={`${item.name} icon`} />
                        </div>

                        <div className="ml-[12px] overflow-hidden" style={getTextContainerStyle()}>
                            <span className="block text-left" style={getUniformTextStyle()}>
                                {t(item.name)}
                            </span>
                        </div>
                    </Link>
                </li>
            );
        },
        [
            t,
            pathname,
            isCollapsed,
            handleKeyDown,
            getUniformTextStyle,
            getTextContainerStyle,
        ]
    );

    return (
        <aside
            className={`flex h-full flex-col bg-white border-r py-3 px-2 border-[#e5e5e5] relative ${isCollapsed ? 'w-[60px]' : 'w-[220px]'}`}
            style={sidebarContainerStyle}
            role="navigation"
            aria-label={t("main navigation")}
            aria-expanded={!isCollapsed}
        >
            <header className={`group relative h-6 flex shrink-0 items-center justify-between`}>
                {isCollapsed ? (
                    <button onClick={toggleSidebar} aria-label={t("Open sidebar")} className="mx-auto font-semibold text-gray-900">R</button>
                ) : (
                    <>
                        <Link href="/activity?view=meetings" aria-label={t("Razor — Meeting Notes")} className="px-3 font-semibold text-gray-900">Razor</Link>
                        <button
                            onClick={toggleSidebar}
                            onKeyDown={e => handleKeyDown(e, toggleSidebar)}
                            className={`${
                                isCollapsed ? '' : ''
                            } text-gray-500 hover:text-gray-800 p-1 rounded-[4px] hover:bg-[#f7f7f7] h-6 w-6 transition-colors focus:outline-none`}
                            aria-label={t("Close sidebar")}
                        >
                            <Image src="/unfold.svg" alt={t("Close")} width={16} height={16} className="transform rotate-180" />
                        </button>
                    </>
                )}
            </header>

            <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-8" role="navigation" aria-label={t("Main menu")}>
                <ul role="list" className="flex flex-1 flex-col">
                    <li>
                        <ul role="list" className="">
                            {navigation.map(renderNavigationItem)}
                            <li className="mt-4 border-t border-gray-200 pt-3">
                                <h2 id="sidebar-settings" className={isCollapsed ? 'sr-only' : 'mb-1 px-3 text-xs font-semibold text-gray-600'}>{t("Settings")} </h2>
                                <ul aria-labelledby="sidebar-settings" className={isCollapsed ? '' : 'ml-3 border-l border-gray-200 pl-1'}>
                                    {settingsLinks.map(item => (
                                        <li key={item.href}>
                                            <Link href={item.href}
                                                aria-current={pathname === item.href ? 'page' : undefined}
                                                aria-label={t(item.name)}
                                                title={isCollapsed ? t(item.name) : undefined}
                                                className={`flex items-center rounded-md py-2 text-[13px] text-gray-800 hover:bg-gray-100 aria-[current=page]:bg-gray-100 focus-visible:outline focus-visible:outline-2 ${isCollapsed ? 'justify-center' : 'gap-2 px-3'}`}>
                                                <Image src={item.icon} alt="" width={16} height={16} className="shrink-0" />
                                                {!isCollapsed && <span>{t(item.name)}</span>}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        </ul>
                    </li>
                </ul>

                <button
                    onClick={toggleSidebar}
                    onKeyDown={e => handleKeyDown(e, toggleSidebar)}
                    className={`${
                        isCollapsed ? '' : 'opacity-0'
                    } "absolute inset-0 flex items-center justify-center w-full h-[36px] mb-[8px] rounded-[20px] flex justify-center items-center text-gray-500 hover:text-gray-800 rounded-md scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 ease-out focus:outline-none`}
                    aria-label={t("Open sidebar")}
                >
                    <div className="w-[36px] h-[36px] flex items-center justify-center bg-[#f7f7f7] rounded-[20px]">
                        <Image src="/unfold.svg" alt={t("Open")} width={18} height={18} className="h-4.5 w-4.5" />
                    </div>
                </button>

                {!isCollapsed && (
                    <div className="px-2.5 py-2 text-center">
                        <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800">{t("On this Mac")} </span>
                    </div>
                )}

                <div className="mt-auto space-y-[0px]" role="navigation" aria-label={t("Additional links")}>
                    {bottomItems.map(item => (
                        <Link
                            key={item.text}
                            href={item.href}
                            target={item.external ? '_blank' : undefined}
                            rel={item.external ? 'noopener noreferrer' : undefined}
                            aria-current={pathname === item.href ? 'page' : undefined}
                            className={`
                group flex items-center rounded-[6px] px-[12px] py-[8px] text-[13px] text-[#282828]
                hover:text-[#282828] hover:bg-[#f7f7f7] aria-[current=page]:bg-[#f2f2f2] ${isCollapsed ? '' : 'gap-x-[10px]'}
                transition-colors duration-${ANIMATION_DURATION.COLOR_TRANSITION} ease-out 
                focus:outline-none
              `}
                            title={isCollapsed ? t(item.text) : undefined}
                            aria-label={t(item.ariaLabel || '')}
                            style={{ willChange: 'background-color, color' }}
                        >
                            <div className={isCollapsed ? 'hidden' : 'overflow-hidden'}>
                                <span className="" style={getUniformTextStyle()}>
                                    {t(item.text)}
                                </span>
                            </div>
                            <div className="shrink-0 flex items-center justify-center w-4 h-4">
                                <IconComponent
                                    icon={item.icon}
                                    isLucide={false}
                                    alt={`${item.text} icon`}
                                    className={`h-[16px] w-[16px] transition-transform duration-${ANIMATION_DURATION.ICON_HOVER}`}
                                />
                            </div>
                        </Link>
                    ))}
                </div>

            </nav>
        </aside>
    );
};

const Sidebar = memo(SidebarComponent);
Sidebar.displayName = 'Sidebar';

export default Sidebar;
