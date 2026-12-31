import type { Language } from '../types'

const CONTACT_EMAIL = 'rdbdudidjdudhhdpdndydubdbd@gmail.com'

const footerTranslations = {
  'zh-CN': {
    heading: '联系我',
    hint: '欢迎交流摄影与拍摄合作',
    emailLabel: '发送邮件',
    copyright: `© ${new Date().getFullYear()} Framora. 保留所有权利。`,
  },
  en: {
    heading: 'Contact',
    hint: 'Open to photography projects and collaborations',
    emailLabel: 'Send an email',
    copyright: `© ${new Date().getFullYear()} Framora. All rights reserved.`,
  },
} as const

export default function Footer({ language }: { language: Language }) {
  const copy = footerTranslations[language]

  return (
    <footer
      id="contact"
      className="snap-section flex min-h-screen flex-col items-center justify-center py-16 md:py-20"
    >
      <div className="glass-card mx-auto w-full max-w-3xl rounded-[2rem] px-6 py-14 text-center lg:px-8">
        <h2 className="font-helvetica-neue text-2xl tracking-tight text-brand-dark md:text-3xl">
          {copy.heading}
        </h2>
        <p className="mt-3 text-sm text-brand-dark/55">{copy.hint}</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          aria-label={`${copy.emailLabel}（${CONTACT_EMAIL}）`}
          className="glass-btn mt-6 inline-block rounded-full px-6 py-3 text-lg text-sky-700"
        >
          {CONTACT_EMAIL}
        </a>
        <p className="mt-12 text-xs uppercase tracking-[0.25em] text-brand-dark/40">
          {copy.copyright}
        </p>
      </div>
    </footer>
  )
}
