import PublicRosterViewer from "@/components/public/PublicRosterViewer";

export const metadata = {
    title: 'Cuadrante PPOC',
    description: 'Consulta de horarios para voluntarios',
}

export default function PublicRosterPage() {
    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header Público Simple */}
            <header className="bg-white border-b shadow-sm sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        {/* Aquí puedes poner tu logo */}
                        <div className="bg-black text-white font-bold p-2 rounded-lg">GT</div>
                        <h1 className="text-xl font-bold text-gray-800 hidden sm:block">Cuadrante de Turnos</h1>
                    </div>
                    {/* Enlace para admin por si acaso */}
                    <a href="/login" className="text-sm text-gray-400 hover:text-gray-600">Admin Acceso</a>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 py-8">
                <div className="mb-6 text-center md:text-left">
                    <h2 className="text-2xl font-bold text-gray-900">Consulta tu Horario</h2>
                    <p className="text-gray-500">Selecciona el mes o busca tu nombre para ver cuándo te toca.</p>
                </div>

                <PublicRosterViewer />
            </main>
        </div>
    );
}