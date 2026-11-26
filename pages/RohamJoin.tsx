import React, { useEffect, useRef, useState } from 'react';
import MeetingRoom from './MeetingRoom';

export type RohamMeetingSession = { token: string; room: string; name: string };
export const rohamReturnUrl = 'https://roham.ripfo.ir/';

async function redeemTicket(): Promise<RohamMeetingSession> {
    const ticket = new URLSearchParams(location.hash.slice(1)).get('ticket');
    history.replaceState(history.state, '', location.pathname);
    if (!ticket || !/^[a-f0-9]{64}$/i.test(ticket)) throw new Error('بلیت ورود معتبر نیست.');
    const response = await fetch('/api/integrations/roham/v1/redeem', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ticket })
    });
    if (!response.ok) throw new Error('بلیت ورود معتبر نیست یا منقضی شده است.');
    const { data } = await response.json();
    if (!data || !/^roham-[a-f0-9]{32}$/.test(data.room) || !/^[a-f0-9]{64}$/.test(data.token) ||
        typeof data.name !== 'string') throw new Error('پاسخ ورود معتبر نیست.');
    return data;
}

export default function RohamJoin() {
    const pending = useRef<Promise<RohamMeetingSession>>();
    const [session, setSession] = useState<RohamMeetingSession>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let current = true;
        pending.current ??= redeemTicket();
        pending.current.then(value => { if (current) setSession(value); }, () => { if (current) setFailed(true); });
        return () => { current = false; };
    }, []);
    if (session) return <MeetingRoom rohamSession={session} />;
    return <main dir="rtl" className="min-h-screen grid place-items-center bg-slate-100 p-6 text-slate-900">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
            <p role={failed ? 'alert' : 'status'}>{failed ? 'ورود به جلسه انجام نشد. دوباره از رهام وارد شوید.' : 'در حال بررسی مجوز ورود به جلسه…'}</p>
            <a className="mt-4 inline-block text-blue-700 underline" href={rohamReturnUrl}>بازگشت به رهام</a>
        </div>
    </main>;
}
