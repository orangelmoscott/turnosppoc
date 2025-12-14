import { headers, cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function Login(props: { searchParams: Promise<{ message: string }> }) {
    const searchParams = await props.searchParams

    // Esta es la Server Action que procesa el login
    const signIn = async (formData: FormData) => {
        "use server"

        const email = formData.get('email') as string
        const password = formData.get('password') as string
        const supabase = await createClient()

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        })

        if (error) {
            return redirect('/login?message=Credenciales incorrectas')
        }

        return redirect('/admin/voluntarios')
    }

    return (
        <div className="flex-1 flex flex-col w-full px-8 sm:max-w-md justify-center gap-2 mx-auto min-h-screen">
            <form action={signIn} className="animate-in flex-1 flex flex-col w-full justify-center gap-2 text-foreground">
                <h1 className="text-3xl font-bold mb-6 text-center">Panel de Control</h1>

                <label className="text-md" htmlFor="email">Email</label>
                <input
                    className="rounded-md px-4 py-2 bg-inherit border mb-6"
                    name="email"
                    placeholder="admin@ejemplo.com"
                    required
                />

                <label className="text-md" htmlFor="password">Contraseña</label>
                <input
                    className="rounded-md px-4 py-2 bg-inherit border mb-6"
                    type="password"
                    name="password"
                    placeholder="••••••••"
                    required
                />

                <button className="bg-black text-white rounded-md px-4 py-3 mb-2 font-bold hover:bg-gray-800 transition">
                    Iniciar Sesión
                </button>

                {searchParams?.message && (
                    <p className="mt-4 p-4 bg-red-100 text-red-700 text-center rounded-md">
                        {searchParams.message}
                    </p>
                )}
            </form>
        </div>
    )
}