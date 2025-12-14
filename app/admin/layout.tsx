import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";


import { LogOut, Users, Calendar, MapPin, ClipboardList } from "lucide-react";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  // 1. Verificamos sesión
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/login");
  }

  // 2. Acción para cerrar sesión (Server Action)
  const signOut = async () => {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    return redirect("/login");
  };

  return (
    <div className="flex h-screen bg-gray-100" >
      {/* --- SIDEBAR (Barra Lateral) --- */}
      < aside className="w-64 bg-black text-white hidden md:flex flex-col" >
        {/* Título */}
        < div className="p-6 text-2xl font-bold border-b border-gray-800" >
          Admin Panel
        </div>

        {/* Navegación */}
        <nav className="flex-1 p-4 space-y-2" >
          <Link href="/admin/voluntarios" className="flex items-center gap-3 p-3 rounded hover:bg-gray-800 transition text-gray-300 hover:text-white">
            <Users size={20} /> Voluntarios</Link>
          <Link
            href="/admin/ubicaciones"
            className="flex items-center gap-3 p-3 rounded hover:bg-gray-800 transition text-gray-300 hover:text-white"
          >
            <MapPin size={20} /> Ubicaciones
          </Link>

          <Link href="/admin/turnos" className="flex items-center gap-3 p-3 rounded hover:bg-gray-800 transition text-gray-300 hover:text-white">
            <Calendar size={20} /> Horarios Base
          </Link>
          <Link href="/admin/cuadrantes" className="flex items-center gap-3 p-3 rounded hover:bg-gray-800 transition text-gray-300 hover:text-white">
            <ClipboardList size={20} /> Cuadrantes
          </Link>
        </nav>

        {/* Footer del Sidebar (Usuario + Logout) */}
        <div className="p-4 border-t border-gray-800" >
          <div className="text-xs text-gray-500 mb-2" > Logueado como: </div>
          < div className="text-sm font-bold mb-4 truncate" title={user.email} >
            {user.email}
          </div>

          {/* Formulario necesario para Server Actions en botones */}
          <form action={signOut}>
            <button type="submit" className="flex items-center gap-2 w-full text-red-400 hover:text-red-300 transition text-sm font-medium" >
              <LogOut size={16} /> Cerrar Sesión
            </button>
          </form>
        </div>
      </aside>

      {/* --- CONTENIDO PRINCIPAL --- */}
      <div className="flex-1 flex flex-col overflow-hidden" >
        {/* Header móvil (solo visible en pantallas pequeñas) */}
        < header className="bg-white shadow-sm p-4 md:hidden flex justify-between items-center" >
          <span className="font-bold" > Admin Panel </span>
        </header>

        {/* Aquí se renderizan tus páginas (Voluntarios / Turnos) */}
        <main className="flex-1 overflow-auto p-4 md:p-8" >
          {children}
        </main>
      </div>
    </div>
  );
}