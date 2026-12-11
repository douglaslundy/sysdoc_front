import { createContext, useState, useEffect, useCallback } from "react";
import { parseCookies } from 'nookies';
import Router from 'next/router';
import { api, setAuthToken } from '../services/api';
import { encerrarSessao } from '../utils/sessao';
import { isPublicPath } from '../constants/publicPaths';

export const AuthContext = createContext({});

export function AuthProvider({ children }) {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [myPermissions, setMyPermissions] = useState([]);
    const [authorizedPages, setAuthorizedPages] = useState([]);
    const [capabilities, setCapabilities] = useState({});
    // Starts false; flips to true once the BFF gives a real answer (200 or 401).
    // AuthGuard waits for this before rendering any access decision.
    const [permissionsLoaded, setPermissionsLoaded] = useState(false);

    // Non-sensitive metadata stored in readable cookies (no secrets here)
    const { 'sysvendas.username': username } = parseCookies();
    const { 'sysvendas.profile': profile } = parseCookies();
    const { 'sysvendas.id': user } = parseCookies();

    const loadAuth = useCallback((espera = 2000) => {
        // Single BFF call that validates the httpOnly token and returns permissions together.
        // Also handles session expiry: 401 means the token is gone/expired — clear metadata
        // cookies so _app.js can redirect to login on next route event.
        fetch('/api/auth/me')
            .then(async res => {
                if (res.status === 401 && !isPublicPath(Router.pathname)) {
                    const body = await res.clone().json().catch(() => ({}));
                    encerrarSessao(body.code);
                }
                if (!res.ok && res.status !== 401) throw new Error(`auth/me ${res.status}`);
                return res.ok ? res.json() : null;
            })
            .then(data => {
                if (data?.token) {
                    setAuthToken(data.token);
                    setIsAuthenticated(true);
                    setMyPermissions(data.permissions || []);
                    setAuthorizedPages(data.pages || []);
                    setCapabilities(data.capabilities || {});
                }
                setPermissionsLoaded(true);
            })
            .catch(() => {
                if (isPublicPath(Router.pathname)) return setPermissionsLoaded(true);
                // Falha da plataforma: não decide acesso sem resposta, tenta de novo.
                setTimeout(() => loadAuth(Math.min(espera * 2, 30000)), espera);
            });
    }, []);

    useEffect(() => {
        loadAuth();
    }, [loadAuth]);

    useEffect(() => {
        if (!isAuthenticated) return undefined;

        const pingPresence = () => {
            api.post('/users/presence/ping', { path: Router.pathname }).catch(() => {});
        };

        pingPresence();
        const intervalId = setInterval(pingPresence, 5 * 60 * 1000);

        return () => clearInterval(intervalId);
    }, [isAuthenticated]);

    // Heartbeat: só ação real do usuário (mouse, teclado, toque, rolagem) renova a inatividade no servidor;
    // o ping de presença acima e o polling do chat não contam.
    useEffect(() => {
        if (!isAuthenticated) return undefined;

        let ultimo = 0;
        const marcar = () => {
            const agora = Date.now();
            if (agora - ultimo < 60 * 1000) return;
            ultimo = agora;
            api.post('/session/activity').catch(() => {});
        };
        const eventos = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];

        marcar();
        eventos.forEach(e => window.addEventListener(e, marcar, { passive: true }));

        return () => eventos.forEach(e => window.removeEventListener(e, marcar));
    }, [isAuthenticated]);

    return (
        <AuthContext.Provider
            value={{
                username,
                profile,
                isAuthenticated,
                user,
                myPermissions,
                setMyPermissions,
                authorizedPages,
                setAuthorizedPages,
                capabilities,
                canUseChat: Boolean(capabilities.chat),
                canViewClientTrips: Boolean(capabilities.client_trips_view),
                canViewClientReport: Boolean(capabilities.client_report_view),
                canViewClientHistory: Boolean(capabilities.client_history_view),
                permissionsLoaded,
                loadAuth,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
