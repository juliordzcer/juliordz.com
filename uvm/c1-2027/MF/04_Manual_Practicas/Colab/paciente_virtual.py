"""Paciente virtual de MF C1-2027 (don Ramón): Bergman + cortisol + insulina SC + comidas.
Euler con paso de 1 min. Valores ilustrativos."""
import numpy as np

P = dict(SG=0.01, G0=200, SI=4e-4, p2=0.025, be=0.3, al=0.5, VG=128, VI=12000, n=0.14,
         kab=0.025, tau=40, f=0.9, b=2.0, ke=np.log(2)/90, ka=2/60, Cref=8, Cb=2)
COMIDAS = [(480, 50), (840, 70), (1200, 50)]          # (minuto del día, g de carbohidrato)
HIDRO = [(420, 10), (720, 5), (1020, 5)]              # hidrocortisona (minuto, mg)

def run(basal, bolo, estres=1.0, dias=3, p=None, G_ini=160.0):
    """basal: U/día; bolo: U por 10 g; estres: multiplica la hidrocortisona del día 2.
    Devuelve G (mg/dL), I (μU/mL) y cortisol (μg/dL), minuto a minuto."""
    p = P if p is None else p
    N = int(dias*1440); G, X, B1, B2 = G_ini, 0.0, 0.0, 0.0
    I = basal/1440*1e6/p['VI']/p['n']
    Gs, Is, Cs = np.empty(N), np.empty(N), np.empty(N)
    for t in range(N):
        dia, tm = t//1440, t % 1440
        c, Ra, bol = p['Cb'], 0.0, 0.0
        for d0 in range(max(0, dia-1), dia+1):
            m = estres if d0 == 1 else 1.0
            for th, D in HIDRO:
                s = t - (d0*1440 + th)
                if s > 0: c += m*p['b']*D*p['ka']/(p['ka']-p['ke'])*(np.exp(-p['ke']*s) - np.exp(-p['ka']*s))
            for th, CHO in COMIDAS:
                s = t - (d0*1440 + th)
                if s > 0: Ra += CHO*1000*p['f']*s/p['tau']**2*np.exp(-s/p['tau'])
        for th, CHO in COMIDAS:
            if tm == th: bol = bolo*CHO/10
        B1 += bol
        Co = c/p['Cref']
        dB1 = -p['kab']*B1; dB2 = p['kab']*(B1 - B2)
        dI = -p['n']*I + (basal/1440 + p['kab']*B2)*1e6/p['VI']
        dG = -(p['SG'] + X)*G + p['SG']*p['G0'] + p['be']*(Co - 1) + Ra/p['VG']
        dX = -p['p2']*X + p['p2']*p['SI']/(1 + p['al']*(Co - 1))*I
        B1 += dB1; B2 += dB2; I += dI; G += dG; X += dX; G = max(G, 20)
        Gs[t], Is[t], Cs[t] = G, I, c
    return Gs, Is, Cs
