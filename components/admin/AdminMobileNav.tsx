"use client"
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Users, MapPin, Calendar, ClipboardList, LogOut } from "lucide-react";

const NAV_ITEMS = [
    { href: "/admin/voluntarios", label: "Voluntarios", icon: Users },
    { href: "/admin/ubicaciones", label: "Ubicaciones", icon: MapPin },
    { href: "/admin/turnos", label: "Horarios Base", icon: Calendar },
    { href: "/admin/cuadrantes", label: "Cuadrantes", icon: ClipboardList },
];

interface Props {
    userEmail?: string;
    signOutAction: () => Promise<void>;
}

export default function AdminMobileNav({ userEmail, signOutAction }: Props) {
    const [open, setOpen] = useState(false);
    const pathname = usePathname();

    return (
        <header className="bg-black text-white md:hidden sticky top-0 z-40 shadow">
            <div className="flex items-center justify-between px-4 py-3">
                <span className="font-bold text-lg">Admin Panel</span>
                <button
                    type="button"
                    onClick={() => setOpen(prev => !prev)}
                    aria-label={open ? "Cerrar menú" : "Abrir menú"}
                    aria-expanded={open}
                    className="p-2 rounded hover:bg-gray-800 transition"
                >
                    {open ? <X size={22} /> : <Menu size={22} />}
                </button>
            </div>

            {open && (
                <nav className="border-t border-gray-800 px-4 py-3 space-y-1 bg-black">
                    {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                        const isActive = pathname === href || pathname.startsWith(`${href}/`);
                        return (
                            <Link
                                key={href}
                                href={href}
                                onClick={() => setOpen(false)}
                                className={`flex items-center gap-3 p-3 rounded transition ${isActive
                                    ? "bg-gray-800 text-white font-semibold"
                                    : "text-gray-300 hover:bg-gray-800 hover:text-white"
                                    }`}
                            >
                                <Icon size={20} />
                                {label}
                            </Link>
                        );
                    })}

                    <div className="pt-3 mt-3 border-t border-gray-800">
                        {userEmail && (
                            <div className="text-xs text-gray-400 px-3 mb-2 truncate" title={userEmail}>
                                {userEmail}
                            </div>
                        )}
                        <form action={signOutAction}>
                            <button
                                type="submit"
                                className="flex items-center gap-2 w-full px-3 py-2 rounded text-red-400 hover:bg-gray-800 hover:text-red-300 transition text-sm font-medium"
                            >
                                <LogOut size={16} /> Cerrar Sesión
                            </button>
                        </form>
                    </div>
                </nav>
            )}
        </header>
    );
}
