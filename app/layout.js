import './globals.css';
import Nav from '@/components/Nav';
import EuProvider from '@/components/Eu';

export const metadata = {
    title: 'Nosso Hub',
    description: 'Agenda, compras e hábitos',
};

export default function RootLayout({ children }) {
    return (
        <html lang='pt-BR'>
            <body>
                <EuProvider>
                    <Nav />
                    <div className='md:pl-56 pb-28 md:pb-10'>
                        <main className='max-w-2xl mx-auto px-4 pt-6 md:pt-10'>
                            {children}
                        </main>
                    </div>
                </EuProvider>
            </body>
        </html>
    );
}
