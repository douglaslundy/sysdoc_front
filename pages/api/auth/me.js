import { parseCookies } from 'nookies';
import { fetchWithFallback } from '../../../src/lib/backendUrls';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ message: 'Método não permitido' });
    }

    const cookies = parseCookies({ req });
    const token = cookies['sysvendas.token'];

    if (!token) {
        return res.status(401).json({ message: 'Não autenticado' });
    }

    try {
        // Validate session and load profile permissions in a single round-trip pair
        const [validateRes, permissionsRes] = await Promise.all([
            fetchWithFallback('validate', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
            }).then(({ res }) => res),
            fetchWithFallback('auth/my-permissions', {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                },
            }).then(({ res }) => res),
        ]);

        if (!validateRes.ok) {
            // Só 401 é sessão inválida: 429/5xx são falha passageira e o front não pode deslogar por isso.
            if (validateRes.status !== 401) {
                return res.status(503).json({ message: 'Backend indisponível. Tente novamente.' });
            }
            const body = await validateRes.json().catch(() => ({}));
            return res.status(401).json({ message: 'Token inválido ou expirado', code: body.code });
        }

        // Falha passageira nas permissões não pode virar "usuário sem acesso a nada".
        if (permissionsRes.status === 429 || permissionsRes.status >= 500) {
            return res.status(503).json({ message: 'Backend indisponível. Tente novamente.' });
        }

        const validateData = await validateRes.json();
        const permissionsData = permissionsRes.ok
            ? await permissionsRes.json()
            : { paths: [] };

        return res.status(200).json({
            user: validateData.user,
            token,
            permissions: permissionsData.paths || [],
            pages: permissionsData.pages || [],
            capabilities: permissionsData.capabilities || {},
        });
    } catch (_) {
        return res.status(503).json({ message: 'Backend indisponível ou URL de API inválida.' });
    }
}
