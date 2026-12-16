'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
    { href: '/', label: 'Início', icon: '🏠' },
    { href: '/agenda', label: 'Agenda', icon: '📅' },
    { href: '/compras', label: 'Compras', icon: '🛒' },
    { href: '/tracker', label: 'Hábitos', icon: '✅' },
    { href: '/tarefas', label: 'Tarefas', icon: '📋' },
    { href: '/financas', label: 'Finanças', icon: '💰' },
];

export default function Nav() {
    const path = usePathname();

    return (
        <nav
            className='fixed z-20 inset-x-0 bottom-0 border-t border-line bg-card/95 backdrop-blur
                md:inset-x-auto md:top-0 md:w-56 md:border-t-0 md:border-r'
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            <div className='hidden md:block px-6 pt-8 pb-5 text-lg font-bold'>
                Nosso Hub
            </div>
            <ul className='flex md:flex-col md:gap-1 md:px-3'>
                {links.map((l) => {
                    const ativo =
                        l.href === '/' ? path === '/' : path.startsWith(l.href);
                    return (
                        <li key={l.href} className='flex-1 md:flex-none'>
                            <Link
                                href={l.href}
                                className={`flex flex-col md:flex-row items-center gap-0.5 md:gap-3 py-2 md:px-3 md:py-2.5
                            rounded-xl text-xs md:text-sm font-medium ${
                                ativo
                                    ? 'text-accent md:bg-accent-soft'
                                    : 'text-muted hover:text-ink'
                            }`}
                            >
                                <span className='text-xl md:text-lg'>
                                    {l.icon}
                                </span>
                                {l.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
