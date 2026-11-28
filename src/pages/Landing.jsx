import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, MessageSquare, Bell, Users, Zap, Droplets } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

export default function Landing() {
  const { t } = useT();
  const FEATURES = [
    { icon: Shield, title: t('landing.f1t'), desc: t('landing.f1d'), color: 'text-red-500', bg: 'bg-red-50' },
    { icon: MessageSquare, title: t('landing.f2t'), desc: t('landing.f2d'), color: 'text-blue-500', bg: 'bg-blue-50' },
    { icon: Bell, title: t('landing.f3t'), desc: t('landing.f3d'), color: 'text-amber-500', bg: 'bg-amber-50' },
    { icon: Zap, title: t('landing.f4t'), desc: t('landing.f4d'), color: 'text-yellow-500', bg: 'bg-yellow-50' },
    { icon: Droplets, title: t('landing.f5t'), desc: t('landing.f5d'), color: 'text-cyan-500', bg: 'bg-cyan-50' },
    { icon: Users, title: t('landing.f6t'), desc: t('landing.f6d'), color: 'text-green-500', bg: 'bg-green-50' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-hidden bg-gradient-to-br from-primary via-green-700 to-green-900 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute left-10 top-10 h-72 w-72 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-secondary blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-5xl px-6 py-20 text-center">
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur">
              🌿 {t('landing.tag')}
            </div>
            <h1 className="mb-4 text-4xl font-bold leading-tight md:text-6xl">
              {t('landing.title1')}<br />
              <span className="text-secondary">{t('landing.title2')}</span>
            </h1>
            <p className="mx-auto mb-10 max-w-2xl text-lg text-white/80 md:text-xl">{t('landing.sub')}</p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Link to="/report">
                <Button size="lg" className="rounded-xl bg-secondary px-8 py-6 text-lg font-semibold text-secondary-foreground hover:bg-secondary/90">
                  {t('landing.report')}
                </Button>
              </Link>
              <Link to="/panchayat-login">
                <Button size="lg" variant="outline" className="rounded-xl border-white/40 bg-transparent px-8 py-6 text-lg text-white hover:bg-white/10">
                  {t('landing.panchayat')}
                </Button>
              </Link>
              <Link to="/manager-login">
                <Button size="lg" variant="outline" className="rounded-xl border-white/40 bg-transparent px-8 py-6 text-lg text-white hover:bg-white/10">
                  {t('landing.manager')}
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-20">
        <h2 className="mb-12 text-center text-3xl font-bold">{t('landing.featuresTitle')}</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className="rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-lg"
            >
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${f.bg}`}>
                <f.icon className={`h-6 w-6 ${f.color}`} />
              </div>
              <h3 className="mb-2 text-lg font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="border-t border-border bg-primary/5 py-16 text-center">
        <h2 className="mb-4 text-2xl font-bold">{t('landing.ctaTitle')}</h2>
        <p className="mb-8 text-muted-foreground">{t('landing.ctaSub')}</p>
        <Link to="/report">
          <Button size="lg" className="rounded-xl bg-primary px-10 py-6 text-lg text-primary-foreground">{t('landing.ctaBtn')}</Button>
        </Link>
      </div>
    </div>
  );
}
