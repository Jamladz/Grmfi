import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Users,
  Scale,
  Languages,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Database,
  Flame,
  Award
} from 'lucide-react';
import { triggerHaptic } from '../lib/telegram';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Language = 'en' | 'ar' | 'ru' | 'fa';

interface PolicyArticle {
  id: string;
  badge: string;
  title: string;
  tone: 'indigo' | 'amber' | 'rose' | 'emerald' | 'sky';
  body: string;
  bullets: string[];
}

interface PrivacyPolicyTranslation {
  title: string;
  subtitle: string;
  version: string;
  auditBadge: string;
  closeBtn: string;
  bannerTag: string;
  bannerEffective: string;
  bannerTitle: string;
  bannerBody: string;
  kpis: {
    outcomeLabel: string;
    outcomeValue: string;
    refundLabel: string;
    refundValue: string;
    teamLabel: string;
    teamValue: string;
    communityLabel: string;
    communityValue: string;
  };
  articles: PolicyArticle[];
  footerTitle: string;
  footerSub: string;
}

const LANGUAGES: { code: Language; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
  { code: 'fa', label: 'فارسی', flag: '🇮🇷' }
];

const TRANSLATIONS: Record<Language, PrivacyPolicyTranslation> = {
  en: {
    title: 'Privacy Policy & Risk Charter',
    subtitle: 'Official Venture Disclosure, TGE Priority Allocation & Community Compact of GRMF Fi',
    version: 'v3.2 Charter',
    auditBadge: 'Official Policy',
    closeBtn: 'I Understand & Agree to the Privacy Policy',
    bannerTag: 'Executive Transparency Pledge',
    bannerEffective: 'Effective: 2026 – 2027',
    bannerTitle: 'On-Chain Contributor Priority, Venture Risks & Shared Destiny',
    bannerBody:
      'By accessing or participating in the GRMF Fi ecosystem, you acknowledge that users who actively participate with verified on-chain TON transactions will receive the largest token allocation share during official listing (TGE). Furthermore, you acknowledge that this project is a real-world Web3 venture that may either succeed and emerge into the light or encounter obstacles and fail (with no refunds in case of failure), and that true victory requires serious work from the founders alongside strong community solidarity.',
    kpis: {
      outcomeLabel: 'On-Chain Contributors',
      outcomeValue: 'Largest Listing Share',
      refundLabel: 'Failure Refund Policy',
      refundValue: '0% Non-Refundable',
      teamLabel: 'Founders’ Duty',
      teamValue: 'Serious Execution',
      communityLabel: 'Community Duty',
      communityValue: 'Full Solidarity'
    },
    articles: [
      {
        id: 'onchain-priority',
        badge: 'ARTICLE 01 • LISTING & TGE PRIORITY ALLOCATION',
        title: 'Maximum Listing Share for On-Chain Transaction Participants',
        tone: 'indigo',
        body:
          'GRMF Fi operates on a verifiable Proof-of-Contribution economic model. Users who actively support and participate in the protocol through real on-chain TON transactions—including Public Presale purchases, Airdrop Multiplier Boosters, On-Chain Verification Passes, and Daily Check-Ins—are mathematically guaranteed to receive the largest allocation share, highest multiplier weight, and priority distribution privileges during the official Token Generation Event (TGE) and exchange listing.',
        bullets: [
          'Dominant Allocation Weight: Wallets with verified on-chain TON transactions are placed in the Tier-1 priority distribution pool with up to 6.5x higher token weight than standard free accounts.',
          '100% Instant TGE Unlock & Early Trading: On-chain contributors enjoy accelerated or immediate 100% token unlock at listing without multi-month vesting delays.',
          'Cryptographic Proof-of-Support: Every TON transaction hash is permanently indexed on-chain, directly increasing your wallet’s final snapshot share upon listing.'
        ]
      },
      {
        id: 'venture-outcome',
        badge: 'ARTICLE 02 • VENTURE VIABILITY',
        title: 'Project Outcome: Potential to Emerge into the Light or Fail',
        tone: 'amber',
        body:
          'GRMF Fi is an emerging decentralized financial protocol built on the TON Blockchain. We believe in complete transparency with every user: like any early-stage blockchain startup or technological venture, the project carries both the genuine potential to succeed and emerge into the light (achieving official Token Generation Event, deep DEX/CEX liquidity, and global adoption) AND the real possibility of facing market, technical, or operational challenges that could lead to project failure.',
        bullets: [
          'Participation in GRMF Fi represents engagement with an ambitious, early-stage Web3 protocol undergoing continuous development.',
          'Cryptocurrency market conditions, liquidity dynamics, and regulatory environments are inherently volatile and cannot be guaranteed.',
          'Every user participates with full awareness of both the project’s high-growth vision and the possibility that the venture may not succeed.'
        ]
      },
      {
        id: 'non-refundable',
        badge: 'ARTICLE 03 • STRICT NO-REFUND POLICY',
        title: 'Finality of Contributions & Non-Refundability in Case of Failure',
        tone: 'rose',
        body:
          'All financial contributions, TON blockchain transactions, Presale purchases, Airdrop Multiplier Boosters, and On-Chain Daily Check-Ins executed within GRMF Fi are strictly voluntary, final, and irreversible. In the event that the project faces delays, restructuring, or fails to achieve its final launch objectives, NO FUNDS OR CRYPTOCURRENCY CONTRIBUTIONS WILL BE REFUNDED under any circumstances.',
        bullets: [
          'Absolute Finality: On-chain transactions settled on the TON Mainnet cannot be reversed, canceled, or reimbursed.',
          'Infrastructure Allocation: Contributed funds are directly utilized to cover server infrastructure, security audits, liquidity provisioning, and protocol operations.',
          'Personal Risk Responsibility: Users must never contribute funds or digital assets that they cannot afford to lose entirely.'
        ]
      },
      {
        id: 'shared-responsibility',
        badge: 'ARTICLE 04 • DUAL PILLAR OF VICTORY',
        title: 'Founders’ Serious Commitment & Community Solidarity',
        tone: 'emerald',
        body:
          'No Web3 project reaches greatness by code alone. For GRMF Fi to succeed and emerge into the light, two fundamental forces must work together in complete harmony: First, the project owners and core engineering team must work with utmost seriousness, discipline, and integrity. Second, the community must unite in true solidarity—supporting organic expansion, advocating for the ecosystem, and participating in good faith.',
        bullets: [
          'Duty of Project Owners: Unwavering diligence, continuous technical development, transparent management, and tireless execution toward TGE.',
          'Duty of Community Solidarity: Collective unity, authentic referrals, active participation, and defending the ecosystem as one united family.',
          'Shared Victory: When dedicated founders build with seriousness and the community stands together in solidarity, the project maximizes its path to historic success.'
        ]
      },
      {
        id: 'data-privacy',
        badge: 'ARTICLE 05 • DATA PRIVACY & NON-CUSTODIAL SECURITY',
        title: 'User Privacy, Telegram Telemetry & Wallet Protection',
        tone: 'sky',
        body:
          'GRMF Fi operates on a strict data-minimization and 100% non-custodial architecture. We only process public Telegram Mini-App session identifiers and public TON wallet addresses connected via TON Connect 2.0 to synchronize your rewards, XP, referral milestones, and Anti-Sybil verification.',
        bullets: [
          'Zero Private Key Access: GRMF Fi never requests, accesses, or stores your private keys, recovery seed phrases, or wallet passwords.',
          'Minimal Telegram Data: We store your public Telegram ID, username, and optional notification permission solely to safeguard your progress and deliver official updates.',
          'Anti-Sybil Protection: Automated bot farms, multi-account abuse, or fraudulent manipulations result in permanent disqualification to protect honest community members.'
        ]
      }
    ],
    footerTitle: 'Non-Custodial & Community-Powered Protocol',
    footerSub: 'Built on founder diligence, radical transparency, and community solidarity on TON Mainnet'
  },
  ar: {
    title: 'سياسة الخصوصية وميثاق المخاطر',
    subtitle: 'الميثاق الرسمي لأولوية الإدراج، وسياسة عدم الاسترداد، ومسؤولية النجاح المشتركة في GRMF Fi',
    version: 'الإصدار v3.2',
    auditBadge: 'وثيقة رسمية معتمدة',
    closeBtn: 'قرأت وأوافق على سياسة الخصوصية والمخاطر',
    bannerTag: 'ميثاق الصراحة والشفافية المطلقة',
    bannerEffective: 'ساري المفعول: 2026 – 2027',
    bannerTitle: 'أولوية المشاركين بالمعاملات عند الإدراج، ومخاطر المشروع، والمصير المشترك',
    bannerBody:
      'بدخولك ومشاركتك في منظومة GRMF Fi، فإنك تقر بعلمك بأن المستخدمين الذين شاركوا بمعاملات حقيقية على الشبكة سيكون لهم النصيب الأكبر والأولوية القصوى أثناء الإدراج الرسمي (TGE). كما تقر بأن هذا المشروع قابل للنجاح والخروج إلى النور وقابل أيضاً للفشل (مع عدم استرجاع الأموال في حالة الفشل)، وأن نجاحه يتطلب العمل الجاد من أصحاب المشروع إلى جانب تكاتف المجتمع صفاً واحداً.',
    kpis: {
      outcomeLabel: 'المشاركون بالمعاملات',
      outcomeValue: 'النصيب الأكبر عند الإدراج',
      refundLabel: 'استرجاع الأموال عند الفشل',
      refundValue: '0% لا يتم الاسترجاع',
      teamLabel: 'واجب أصحاب المشروع',
      teamValue: 'العمل بجدية تامة',
      communityLabel: 'واجب المجتمع',
      communityValue: 'التكاتف والاتحاد'
    },
    articles: [
      {
        id: 'onchain-priority',
        badge: 'البند 01 • الأولوية والنصيب الأكبر أثناء الإدراج (TGE)',
        title: 'تخصيص الحصة الأكبر للمستخدمين المشاركين بمعاملات على الشبكة',
        tone: 'indigo',
        body:
          'يعتمد بروتوكول GRMF Fi نظام التوزيع العادل القائم على إثبات المساهمة الفعلية (Proof-of-Contribution). وبموجب هذا الميثاق، فإن المستخدمين الذين قاموا بالمشاركة ودعم المنظومة عبر معاملات حقيقية على شبكة TON (بما في ذلك المشاركة في البيع المسبق Presale، وتفعيل بطاقات معززات التوزيع Boosters، وتوثيق المحفظة، وتسجيل الدخول اليومي على السلسلة) سيكون لهم النصيب الأكبر، والوزن التخصيصي الأعلى، والأولوية المطلقة في استلام وتداول العملة أثناء الإدراج الرسمي (TGE).',
        bullets: [
          'الحصة العظمى من التوزيع: المحافظ التي نفذت معاملات موثقة على شبكة TON تُدرج في الفئة الأولى (Tier-1 Priority Pool) وتحصل على مضاعفة لحصتها تصل إلى 6.5x مقارنة بالحسابات المجانية.',
          'فك القفل الفوري وأولوية التداول: يتمتع المشاركون بالمعاملات بميزة فتح أرصدتهم بنسبة 100% فور الإدراج دون فترات تجميد، مع أولوية السحب والتداول المبكر على المنصات.',
          'توثيق المساهمة على البلوكشين: يتم تسجيل كل معاملة TON تلقائياً في سجل اللقطة النهائية (Snapshot)، مما يضمن ارتفاع نصيب المحفظة بشكل مباشر ومضمون عند الإدراج.'
        ]
      },
      {
        id: 'venture-outcome',
        badge: 'البند 02 • مصير المشروع واحتمالاته',
        title: 'شفافية المصير: إمكانية نجاح المشروع وخروجه إلى النور أو فشله',
        tone: 'amber',
        body:
          'إن مشروع GRMF Fi هو بروتوكول مالي لامركزي ناشئ مبني على شبكة TON. نحن نلتزم بالصراحة المطلقة مع جميع المستخدمين: شأنه شأن أي مشروع ناشئ في عالم البلوكشين والعملات الرقمية، يحمل هذا المشروع فرصة حقيقية وكبيرة للنجاح والخروج إلى النور (عبر الإدراج الرسمي TGE، وتوفير السيولة في المنصات، والتوسع العالمي)، كما يحمل في الوقت ذاته احتمالية التعرض لعقبات سوقية أو تقنية قد تؤدي إلى تعثره أو فشله.',
        bullets: [
          'المشاركة في GRMF Fi تعني التفاعل مع مشروع Web3 ناشئ وطموح يمر بمراحل البناء والتطوير المستمر.',
          'تقلبات سوق العملات الرقمية وظروف السيولة العالمية هي عوامل متغيرة لا يمكن ضمانها مسبقاً بنسبة مطلقة.',
          'يشارك كل مستخدم وهو على وعي كامل بفرص نجاح المشروع الواعدة وكذلك باحتمالية عدم توفيقه أو فشله.'
        ]
      },
      {
        id: 'non-refundable',
        badge: 'البند 03 • سياسة عدم استرجاع الأموال',
        title: 'نهائية المعاملات وعدم استرجاع الأموال في حالة فشل المشروع',
        tone: 'rose',
        body:
          'إن جميع المساهمات المالية ومعاملات شبكة TON (بما في ذلك المشاركة في البيع المسبق Presale، وشراء معززات التوزيع Boosters، وتسجيل الدخول اليومي على السلسلة) هي معاملات طوعية، نهائية، وغير قابلة للعكس على البلوكشين. وفي حالة تعثر المشروع أو فشله في الوصول إلى أهدافه النهائية لأي سبب كان، فإنه لا يتم استرجاع الأموال أو العملات المدفوعة تحت أي ظرف من الظروف.',
        bullets: [
          'عدم الاسترداد القطعي: كافة المعاملات الموثقة على شبكة TON Mainnet هي معاملات نهائية لا يمكن إلغاؤها أو المطالبة باسترداد قيمتها.',
          'توظيف الموارد: تُوجه مساهمات البروتوكول مباشرة لتغطية تكاليف الخوادم، والتطوير التقني، وتأمين البنية التحتية، وبناء السيولة.',
          'المسؤولية الفردية: يلتزم المستخدم بعدم المساهمة بأي مبالغ مالية لا يتحمل مخاطرة فقدانها في حال تعثر المشروع.'
        ]
      },
      {
        id: 'shared-responsibility',
        badge: 'البند 04 • ركيزتا النجاح والخروج إلى النور',
        title: 'جدية أصحاب المشروع وتكاتف المجتمع صفاً واحداً',
        tone: 'emerald',
        body:
          'لا ينجح أي مشروع في عالم العملات الرقمية بالبرمجة وحدها؛ فلكي ينجح مشروع GRMF Fi ويخرج إلى النور، يجب أن تتحد قوتان أساسيتان لا غنى عن إحداهما: أولاً، يجب على أصحاب المشروع وفريق التطوير العمل بجدية قصوى، وأمانة، وانضباط تقني مستمر. وثانياً، يجب على المجتمع التكاتف والتعاضد في نشر المشروع، ودعم نموه الحقيقي، والمشاركة الإيجابية الفعالة.',
        bullets: [
          'واجب أصحاب المشروع: العمل الجاد والمتواصل على تطوير المنظومة، وتأمين العقود الذكية، وإدارة المشروع بشفافية وإخلاص حتى الإدراج.',
          'واجب تكاتف المجتمع: الالتفاف حول المشروع بروح الفريق الواحد، والدعوات الحقيقية الصادقة، والتفاعل المستمر هو الوقود الذي يقود المشروع نحو القمة.',
          'المصير المشترك: عندما تجتمع جدية أصحاب المشروع مع قوة وتكاتف المجتمع، تتضاعف فرص خروج المشروع إلى النور وتحقيق نجاح تاريخي.'
        ]
      },
      {
        id: 'data-privacy',
        badge: 'البند 05 • خصوصية البيانات وأمان المحافظ',
        title: 'حماية بيانات المستخدمين والمحافظ غير الاحتجازية (Non-Custodial)',
        tone: 'sky',
        body:
          'يعمل تطبيق GRMF Fi وفق مبدأ تقليل البيانات والربط غير الاحتجازي الكامل. نحن نعالج فقط المعرفات العامة لجلسة تلغرام وعنوان محفظة TON العام المرتبط عبر بروتوكول TON Connect 2.0 لمزامنة رصيدك، ونقاط الخبرة XP، والإحالات، وحماية المجتمع من الحسابات الوهمية.',
        bullets: [
          'عدم الوصول للمفاتيح الخاصة: لا يطلب التطبيق أبداً ولا يخزن عبارات الاسترداد السرية (Seed Phrase) أو المفاتيح الخاصة بمحفظتك.',
          'بيانات تلغرام الأساسية: يتم حفظ معرف تلغرام العام واسم المستخدم وصلاحية الإشعارات فقط لحفظ تقدمك وإرسال التحديثات الرسمية.',
          'مكافحة التلاعب (Anti-Sybil): أي استخدام للبوتات الوهمية أو التلاعب بالإحالات يؤدي إلى استبعاد الحساب لحماية حقوق المجتمع المتكاتف.'
        ]
      }
    ],
    footerTitle: 'بروتوكول غير احتجازي قائم على تكاتف المجتمع',
    footerSub: 'مبني على الصراحة المطلقة، وجدية المؤسسين، ووحدة المجتمع على شبكة TON'
  },
  ru: {
    title: 'Политика конфиденциальности и рисков',
    subtitle: 'Официальная декларация приоритета на листинге, невозврата средств и устава GRMF Fi',
    version: 'Версия v3.2',
    auditBadge: 'Официальный устав',
    closeBtn: 'Я понимаю и принимаю Политику конфиденциальности',
    bannerTag: 'Декларация полной прозрачности',
    bannerEffective: 'Действует: 2026 – 2027',
    bannerTitle: 'Приоритет участников с транзакциями, риски проекта и общая ответственность',
    bannerBody:
      'Участвуя в экосистеме GRMF Fi, вы подтверждаете, что пользователи, совершавшие ончейн-транзакции в сети TON, получат наибольшую долю токенов при официальном листинге (TGE). Вы также осознаете, что проект может как добиться успеха и выйти в свет, так и потерпеть неудачу (без возврата средств), а для победы необходимы серьезный труд основателей и сплоченность сообщества.',
    kpis: {
      outcomeLabel: 'Участники с транзакциями',
      outcomeValue: 'Наибольшая доля TGE',
      refundLabel: 'Возврат при неудаче',
      refundValue: '0% Без возврата',
      teamLabel: 'Долг основателей',
      teamValue: 'Серьезная работа',
      communityLabel: 'Долг сообщества',
      communityValue: 'Сплоченность'
    },
    articles: [
      {
        id: 'onchain-priority',
        badge: 'СТАТЬЯ 01 • ПРИОРИТЕТ И НАИБОЛЬШАЯ ДОЛЯ НА ЛИСТИНГЕ (TGE)',
        title: 'Максимальная аллокация для участников с ончейн-транзакциями',
        tone: 'indigo',
        body:
          'Протокол GRMF Fi построен на модели доказательства реального вклада (Proof-of-Contribution). Пользователи, которые активно поддержали экосистему реальными транзакциями в блокчейне TON (включая участие в Пресейле, покупку бустеров распределения, ончейн-верификацию и ежедневные чек-ины), гарантированно получат наибольшую долю токенов, максимальный мультипликатор и приоритет при официальном листинге (TGE).',
        bullets: [
          'Максимальный вес распределения: Кошельки с подтвержденными транзакциями TON попадают в пул первого уровня (Tier-1) с увеличением доли до 6.5x по сравнению с обычными аккаунтами.',
          '100% разблокировка на TGE и ранние торги: Участники с ончейн-транзакциями получают мгновенный разлок токенов при листинге без многомесячных задержек вестинга.',
          'Ончейн-фиксация вклада: Каждая транзакция в сети TON навсегда записывается в финальный снэпшот, напрямую увеличивая итоговый баланс кошелька на листинге.'
        ]
      },
      {
        id: 'venture-outcome',
        badge: 'СТАТЬЯ 02 • ПЕРСПЕКТИВЫ И РИСКИ ПРОЕКТА',
        title: 'Жизнеспособность проекта: выход в свет или риск неудачи',
        tone: 'amber',
        body:
          'GRMF Fi — это развивающийся децентрализованный финансовый протокол на блокчейне TON. Мы придерживаемся абсолютной честности: как и любой блокчейн-стартап на ранней стадии, проект имеет как высокий потенциал добиться успеха и выйти в свет (провести TGE, обеспечить ликвидность на DEX/CEX и глобальный рост), так и реальный риск столкнуться с рыночными или техническими преградами и потерпеть неудачу.',
        bullets: [
          'Участие в GRMF Fi означает взаимодействие с экспериментальным Web3-протоколом ранней стадии.',
          'Волатильность крипторынка и условия ликвидности не могут быть гарантированы заранее.',
          'Каждый пользователь осознает как перспективы роста проекта, так и естественные риски крипто-венчуров.'
        ]
      },
      {
        id: 'non-refundable',
        badge: 'СТАТЬЯ 03 • ПОЛИТИКА НЕВОЗВРАТА СРЕДСТВ',
        title: 'Окончательность транзакций и отсутствие возврата при неудаче',
        tone: 'rose',
        body:
          'Все финансовые взносы, транзакции в сети TON, покупки на Пресейле, бустеры аирдропа и ежедневные ончейн чек-ины являются добровольными, окончательными и необратимыми. В случае задержки, реструктуризации или полного провала проекта НИКАКИЕ СРЕДСТВА ИЛИ КРИПТОВАЛЮТНЫЕ ВЗНОСЫ НЕ ВОЗВРАЩАЮТСЯ ни при каких обстоятельствах.',
        bullets: [
          'Отсутствие возвратов: Транзакции в сети TON Mainnet не могут быть отменены или компенсированы.',
          'Использование ресурсов: Средства направляются на серверную инфраструктуру, разработку, безопасность и развитие экосистемы.',
          'Личная ответственность: Никогда не вкладывайте средства, потерю которых вы не можете себе позволить.'
        ]
      },
      {
        id: 'shared-responsibility',
        badge: 'СТАТЬЯ 04 • ДВА СТОЛПА УСПЕХА',
        title: 'Серьезная работа основателей и сплоченность сообщества',
        tone: 'emerald',
        body:
          'Ни один Web3-проект не побеждает только за счет кода. Чтобы GRMF Fi вышел в свет и добился триумфа, необходимы две силы: во-первых, создатели проекта должны работать с максимальной серьезностью, честностью и технической дисциплиной; во-вторых, сообщество должно проявить единство и сплоченность, активно поддерживая органический рост.',
        bullets: [
          'Обязанность основателей: Непрерывная разработка, защита смарт-контрактов, прозрачное управление и упорный труд до TGE.',
          'Обязанность сообщества: Сплоченность, честные приглашения, активное участие и поддержка проекта как единой команды.',
          'Общая победа: Когда серьезный труд команды соединяется с единством сообщества, проект обретает максимальный шанс на успех.'
        ]
      },
      {
        id: 'data-privacy',
        badge: 'СТАТЬЯ 05 • КОНФИДЕНЦИАЛЬНОСТЬ И БЕЗОПАСНОСТЬ',
        title: 'Защита данных и некастодиальная архитектура кошельков',
        tone: 'sky',
        body:
          'GRMF Fi работает по принципу минимизации данных и 100% некастодиального подключения. Мы обрабатываем только публичные идентификаторы Telegram и публичный адрес кошелька TON через TON Connect 2.0 для синхронизации баланса, XP, рефералов и защиты от ботов.',
        bullets: [
          'Никакого доступа к приватным ключам: Приложение никогда не запрашивает и не хранит сид-фразы или приватные ключи.',
          'Данные Telegram: Публичный ID, имя пользователя и разрешение на уведомления используются только для сохранения прогресса.',
          'Защита Anti-Sybil: Использование ботов или мультиаккаунтов ведет к дисквалификации для защиты честного сообщества.'
        ]
      }
    ],
    footerTitle: 'Некастодиальный протокол, движимый сообществом',
    footerSub: 'Построен на серьезном труде основателей, честности и единстве сообщества в сети TON'
  },
  fa: {
    title: 'سیاست حفظ حریم خصوصی و منشور ریسک',
    subtitle: 'منشور رسمی اولویت در لیستینگ، سیاست عدم استرداد وجه و میثاق همبستگی جامعه GRMF Fi',
    version: 'نسخه v3.2',
    auditBadge: 'منشور رسمی',
    closeBtn: 'سیاست حریم خصوصی و ریسک را مطالعه کردم و می‌پذیرم',
    bannerTag: 'میثاق شفافیت و صداقت مطلق',
    bannerEffective: 'معتبر در: ۲۰۲۶ – ۲۰۲۷',
    bannerTitle: 'سهم حداکثری مشارکت‌کنندگان با تراکنش، ریسک‌های پروژه و سرنوشت مشترک',
    bannerBody:
      'با ورود و مشارکت در اکوسیستم GRMF Fi، شما آگاه هستید کاربرانی که با انجام تراکنش‌های واقعی روی شبکه TON در پروژه مشارکت کرده‌اند، بیشترین سهم و بالاترین اولویت را در زمان لیست شدن رسمی (TGE) دریافت خواهند کرد. همچنین می‌پذیرید که این پروژه ممکن است به موفقیت بزرگ دست یابد یا با شکست مواجه شود (بدون بازگشت وجه در صورت شکست) و پیروزی نهایی نیازمند کار جدی صاحبان پروژه و همبستگی جامعه است.',
    kpis: {
      outcomeLabel: 'مشارکت‌کنندگان با تراکنش',
      outcomeValue: 'بیشترین سهم در لیستینگ',
      refundLabel: 'بازگشت وجه در صورت شکست',
      refundValue: '0% غیرقابل استرداد',
      teamLabel: 'وظیفه صاحبان پروژه',
      teamValue: 'تلاش و جدیت کامل',
      communityLabel: 'وظیفه جامعه',
      communityValue: 'همبستگی و اتحاد'
    },
    articles: [
      {
        id: 'onchain-priority',
        badge: 'بند ۰۱ • اولویت و بیشترین سهم در زمان لیستینگ (TGE)',
        title: 'اختصاص بزرگ‌ترین سهم توکن به کاربران دارای تراکنش روی شبکه',
        tone: 'indigo',
        body:
          'پروتکل GRMF Fi بر پایه مدل اقتصادی اثبات مشارکت واقعی (Proof-of-Contribution) عمل می‌کند. بر اساس این منشور، کاربرانی که از طریق انجام تراکنش‌های واقعی روی شبکه TON (شامل شرکت در پیش‌فروش Presale، فعال‌سازی کارت‌های بوستر ایردراپ، تایید کیف‌پول و چک-این روزانه) در اکوسیستم مشارکت کرده‌اند، به صورت تضمینی بیشترین سهم تخصیص توکن، بالاترین ضریب پاداش و اولویت ویژه را در زمان لیست شدن رسمی (TGE) دریافت خواهند کرد.',
        bullets: [
          'بیشترین وزن تخصیص در لیستینگ: کیف‌پول‌های دارای تراکنش تاییدشده در شبکه TON در استخر اولویت سطح یک (Tier-1) قرار گرفته و تا 6.5 برابر سهم بیشتری نسبت به حساب‌های عادی دریافت می‌کنند.',
          'آزادسازی ۱۰۰٪ آنی و معامله زودهنگام: مشارکت‌کنندگان دارای تراکنش از امتیاز آزادسازی فوری ۱۰۰٪ توکن‌ها در لحظه لیستینگ بدون دوره قفل چندماهه برخوردار می‌شوند.',
          'ثبت دائمی مشارکت در اسنپ‌شات: هر تراکنش TON به طور مستقیم در اسنپ‌شات نهایی ثبت شده و سهم کیف‌پول کاربر را در هنگام عرضه رسمی به شکل چشمگیری افزایش می‌دهد.'
        ]
      },
      {
        id: 'venture-outcome',
        badge: 'بند ۰۲ • سرنوشت و احتمالات پروژه',
        title: 'شفافیت سرنوشت: امکان موفقیت و شکوفایی پروژه یا شکست آن',
        tone: 'amber',
        body:
          'پروژه GRMF Fi یک پروتکل مالی غیرمتمرکز نوظهور بر بستر بلاکچین TON است. ما به صداقت کامل با کاربران خود پایبندیم: همانند هر استارتاپ بلاکچینی در مراحل اولیه، این پروژه هم شانس واقعی برای موفقیت، شکوفایی و عرضه رسمی (TGE و تامین نقدینگی در صرافی‌ها) را دارد و هم احتمال دارد در برابر موانع بازار یا چالش‌های فنی دچار توقف یا شکست شود.',
        bullets: [
          'مشارکت در GRMF Fi به معنای تعامل با یک پروتکل Web3 نوپا و در حال توسعه مستمر است.',
          'نوسانات بازار ارزهای دیجیتال و شرایط نقدینگی جهانی متغیر بوده و از پیش قابل تضمین مطلق نیستند.',
          'هر کاربر با آگاهی کامل از فرصت‌های رشد پروژه و همچنین ریسک عدم موفقیت آن مشارکت می‌کند.'
        ]
      },
      {
        id: 'non-refundable',
        badge: 'بند ۰۳ • سیاست قطعی عدم استرداد وجه',
        title: 'نهایی بودن تراکنش‌ها و عدم بازگشت وجه در صورت شکست پروژه',
        tone: 'rose',
        body:
          'تمامی مشارکت‌های مالی و تراکنش‌های شبکه TON (شامل خرید در پیش‌فروش Presale، کارت‌های بوستر ایردراپ و چک-این روزانه روی زنجیره) کاملاً داوطلبانه، نهایی و برگشت‌ناپذیر هستند. در صورتی که پروژه با تاخیر مواجه شود یا به هر دلیلی با شکست روبرو گردد، هیچ‌گونه وجه یا رمزارزی تحت هیچ شرایطی مسترد نخواهد شد.',
        bullets: [
          'عدم استرداد قطعی: تراکنش‌های ثبت‌شده در شبکه TON Mainnet نهایی بوده و قابل لغو یا بازپرداخت نیستند.',
          'تخصیص منابع: وجوه دریافتی مستقیماً صرف سرورها، توسعه فنی، امنیت قراردادها و زیرساخت نقدینگی می‌شود.',
          'مسئولیت فردی: کاربران هرگز نباید مبالغی را که توان تحمل ریسک از دست دادن آن را ندارند، وارد کنند.'
        ]
      },
      {
        id: 'shared-responsibility',
        badge: 'بند ۰۴ • دو رکن اصلی پیروزی پروژه',
        title: 'جدیت صاحبان پروژه و همبستگی یکپارچه جامعه',
        tone: 'emerald',
        body:
          'هیچ پروژه غیرمتمرکزی تنها با کدنویسی پیروز نمی‌شود؛ برای اینکه GRMF Fi به ثمر بنشیند و به موفقیت دست یابد، دو نیروی اساسی باید در کنار هم قرار گیرند: نخست، صاحبان پروژه و تیم توسعه باید با نهایت جدیت، تعهد و انضباط فنی کار کنند. دوم، جامعه کاربران باید با همبستگی و اتحاد، از رشد ارگانیک پروژه حمایت کرده و مشارکت فعال داشته باشند.',
        bullets: [
          'وظیفه صاحبان پروژه: تلاش مستمر، توسعه زیرساخت فنی، امنیت قراردادهای هوشمند و مدیریت شفاف تا لحظه لیستینگ.',
          'وظیفه همبستگی جامعه: اتحاد کاربران، دعوت‌های واقعی و حمایت همه‌جانبه از اکوسیستم به عنوان یک خانواده واحد.',
          'سرنوشت مشترک: زمانی که جدیت بنیان‌گذاران با همبستگی جامعه همراه شود، شانس موفقیت تاریخی پروژه به حداکثر می‌رسد.'
        ]
      },
      {
        id: 'data-privacy',
        badge: 'بند ۰۵ • حریم خصوصی داده‌ها و امنیت کیف‌پول',
        title: 'حفاظت از اطلاعات کاربران و معماری غیرحضانتی (Non-Custodial)',
        tone: 'sky',
        body:
          'برنامه GRMF Fi بر اساس اصل حداقل‌سازی داده‌ها و اتصال ۱۰۰٪ غیرحضانتی فعالیت می‌کند. ما تنها شناسه‌های عمومی جلسه تلگرام و آدرس عمومی کیف‌پول TON متصل از طریق TON Connect 2.0 را برای همگام‌سازی موجودی، XP، رفرال‌ها و تایید Anti-Sybil پردازش می‌کنیم.',
        bullets: [
          'عدم دسترسی به کلید خصوصی: برنامه هرگز عبارات بازیابی (Seed Phrase) یا کلیدهای خصوصی کیف‌پول شما را درخواست یا ذخیره نمی‌کند.',
          'داده‌های پایه تلگرام: شناسه عمومی تلگرام، نام کاربری و مجوز اعلان‌ها صرفاً برای حفظ پیشرفت حساب و ارسال اطلاعیه‌های رسمی ذخیره می‌شود.',
          'مقابله با ربات‌ها (Anti-Sybil): هرگونه استفاده از مزارع ربات یا تقلب در دعوت‌ها منجر به حذف حساب برای حفاظت از حقوق جامعه واقعی خواهد شد.'
        ]
      }
    ],
    footerTitle: 'پروتکل غیرحضانتی و متکی بر همبستگی جامعه',
    footerSub: 'بناشده بر پایه صداقت مطلق، جدیت تیم سازنده و اتحاد جامعه بر بستر شبکه TON'
  }
};

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  // Default to English ('en') with the exact 4-language switcher bar used in WhitepaperModal
  const [lang, setLang] = useState<Language>('en');

  if (typeof document === 'undefined') return null;

  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar' || lang === 'fa';

  const getToneStyles = (tone: PolicyArticle['tone']) => {
    switch (tone) {
      case 'indigo':
        return {
          cardBorder: 'border-indigo-300/90 ring-2 ring-indigo-500/10',
          badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
          bulletColor: 'text-indigo-600'
        };
      case 'rose':
        return {
          cardBorder: 'border-rose-200/90',
          badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
          iconBg: 'bg-rose-50 text-rose-600 border-rose-200/70',
          bulletColor: 'text-rose-500'
        };
      case 'amber':
        return {
          cardBorder: 'border-amber-200/90',
          badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
          iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
          bulletColor: 'text-amber-500'
        };
      case 'emerald':
        return {
          cardBorder: 'border-emerald-200/90',
          badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
          bulletColor: 'text-emerald-500'
        };
      case 'sky':
      default:
        return {
          cardBorder: 'border-sky-200/90',
          badgeBg: 'bg-sky-50 text-[#0088CC] border-sky-200',
          iconBg: 'bg-sky-50 text-[#0088CC] border-sky-200/70',
          bulletColor: 'text-[#0088CC]'
        };
    }
  };

  const getSectionIcon = (id: string) => {
    switch (id) {
      case 'onchain-priority':
        return <Award className="w-4 h-4" />;
      case 'venture-outcome':
        return <Flame className="w-4 h-4" />;
      case 'non-refundable':
        return <AlertTriangle className="w-4 h-4" />;
      case 'shared-responsibility':
        return <Users className="w-4 h-4" />;
      case 'data-privacy':
      default:
        return <Lock className="w-4 h-4" />;
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
            dir={isRtl ? 'rtl' : 'ltr'}
            className="w-full max-w-xl bg-[#F8FAFC] rounded-t-[32px] sm:rounded-[32px] text-slate-900 shadow-2xl relative overflow-hidden border-t sm:border border-slate-200/90 h-[90dvh] max-h-[90dvh] flex flex-col justify-between z-10 will-change-transform"
          >
            {/* Top Sticky Institutional Header (Matching WhitepaperModal style) */}
            <div className="bg-white border-b border-slate-200/80 px-4 sm:px-5 pt-3 pb-3 shrink-0">
              {/* Pull Handle */}
              <div className="w-11 h-1.5 bg-slate-200 rounded-full mx-auto mb-2.5" />

              {/* Language Selector Bar (Identical to WhitepaperModal) */}
              <div className="flex items-center justify-between bg-slate-100/90 border border-slate-200/70 p-1 rounded-xl mb-3 gap-1">
                <div className="flex items-center gap-1 text-[10px] font-extrabold text-slate-500 px-1.5 shrink-0">
                  <Languages className="w-3.5 h-3.5 text-[#0088CC] shrink-0" />
                  <span className="hidden sm:inline uppercase tracking-wider text-[9px]">Language</span>
                </div>

                <div className="grid grid-cols-4 gap-1 flex-1 min-w-0">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setLang(l.code);
                      }}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap min-w-0 ${
                        lang === l.code
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-transparent text-slate-600 hover:bg-white/70'
                      }`}
                    >
                      <span className="text-[11px] leading-none shrink-0">{l.flag}</span>
                      <span className="truncate">{l.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Document Title Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-sm shrink-0 border border-slate-800">
                    <Scale className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-tight truncate">
                        {t.title}
                      </h2>
                      <span className="text-[9px] font-extrabold uppercase tracking-wider bg-sky-50 text-[#0088CC] px-2 py-0.5 rounded-md border border-sky-200 shrink-0">
                        {t.version}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                        <ShieldCheck className="w-3 h-3" /> {t.auditBadge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium line-clamp-1 mt-0.5">
                      {t.subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body Content */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
              <motion.div
                key={`privacy-body-${lang}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {/* Executive Hero Banner (Matching WhitepaperModal dark card) */}
                <div className="bg-slate-900 text-white p-5 rounded-3xl border border-slate-800 shadow-md relative overflow-hidden">
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/25 px-2.5 py-1 rounded-lg">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.bannerTag}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 font-bold">
                      {t.bannerEffective}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug mb-2">
                    {t.bannerTitle}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed font-normal">
                    {t.bannerBody}
                  </p>

                  {/* 4 Key Charter Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-4 border-t border-slate-800">
                    <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                      <span className="text-[9px] text-slate-400 font-bold block">
                        {t.kpis.outcomeLabel}
                      </span>
                      <span className="text-xs font-extrabold text-amber-400 mt-0.5 block">
                        {t.kpis.outcomeValue}
                      </span>
                    </div>
                    <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                      <span className="text-[9px] text-slate-400 font-bold block">
                        {t.kpis.refundLabel}
                      </span>
                      <span className="text-xs font-extrabold text-rose-400 mt-0.5 block">
                        {t.kpis.refundValue}
                      </span>
                    </div>
                    <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                      <span className="text-[9px] text-slate-400 font-bold block">
                        {t.kpis.teamLabel}
                      </span>
                      <span className="text-xs font-extrabold text-sky-400 mt-0.5 block">
                        {t.kpis.teamValue}
                      </span>
                    </div>
                    <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                      <span className="text-[9px] text-slate-400 font-bold block">
                        {t.kpis.communityLabel}
                      </span>
                      <span className="text-xs font-extrabold text-emerald-400 mt-0.5 block">
                        {t.kpis.communityValue}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Policy Articles */}
                {t.articles.map((article) => {
                  const styles = getToneStyles(article.tone);

                  return (
                    <div
                      key={article.id}
                      className={`bg-white rounded-3xl p-4 sm:p-5 border ${styles.cardBorder} shadow-2xs space-y-3`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 ${styles.iconBg}`}
                        >
                          {getSectionIcon(article.id)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <span
                            className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${styles.badgeBg}`}
                          >
                            {article.badge}
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                            {article.title}
                          </h4>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed font-medium">
                        {article.body}
                      </p>

                      <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/70">
                        <ul className="space-y-1.5">
                          {article.bullets.map((bullet, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-[11px] text-slate-700 font-semibold"
                            >
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${styles.bulletColor}`}
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}

                {/* Footer Protocol Badge Card */}
                <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-extrabold text-slate-900 block">
                        {t.footerTitle}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium block">
                        {t.footerSub}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-extrabold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200">
                    TON Mainnet • v3.2
                  </span>
                </div>
              </motion.div>
            </div>

            {/* Sticky Footer Button (Identical to WhitepaperModal) */}
            <div className="bg-white border-t border-slate-200/80 px-4 sm:px-5 py-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  onClose();
                }}
                className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs uppercase tracking-wider transition-all active:scale-[0.99] cursor-pointer shadow-xs flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>{t.closeBtn}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
