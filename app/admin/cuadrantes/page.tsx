import RosterManager from "@/components/admin/RosterManager";

export default function AdminRosterPage() {
    return (
        <main className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-7xl mx-auto">
                <h1 className="text-3xl font-bold mb-2 text-gray-800">Generador de Cuadrantes</h1>
                <p className="text-gray-500 mb-8">
                    Gestión automática de turnos mensuales respetando reglas de disponibilidad, parejas y roles.
                </p>

                <RosterManager />
            </div>
        </main>
    );
}