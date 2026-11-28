import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  User,
  Shield,
  Wallet,
  ChevronRight,
  Trophy,
  Zap,
  Star,
  FileText,
  ArrowUpRight,
  Users,
  Scale
} from 'lucide-react';
import { TOKENS } from '../data/tokens';
import { Token } from '../types';
import { AchievementsModal } from './AchievementsModal';
import { RanksModal } from './RanksModal';
import { WhitepaperModal } from './WhitepaperModal';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { TokenAssetSheet } from './TokenAssetSheet';
import { UsdtOfferWithdrawSheet } from './UsdtOfferWithdrawSheet';
import { HomeScreenShortcutMenuItem } from './HomeScreenShortcutMenuItem';
import { TelegramWriteAccessMenuItem } from './TelegramWriteAccessMenuItem';
import { getUserTotalXp, getUserLevelInfo } from '../lib/levelSystem';
import { triggerHaptic } from '../lib/telegram';

interface ProfileViewProps {
  balances: Record<string, number>;
  userProfile: any;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onSelectTokenForSwap?: (symbol: string) => void;
  onOpenUsdtOfferSheet?: () => void;
}

const USDT_LOGO_URL = 'https://cryptologos.cc/logos/tether-usdt-logo.png';

export const ProfileView: React.FC<ProfileViewProps> = ({
  balances,
  userProfile,
  isAdmin,
  onOpenAdmin,
  onSelectTokenForSwap,
  onOpenUsdtOfferSheet
}) => {
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isRanksOpen, setIsRanksOpen] = useState(false);
  const [isWhitepaperOpen, setIsWhitepaperOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<Token | null>(null);
  const [isUsdtWithdrawOpen, setIsUsdtWithdrawOpen] = useState(false);

  const rawUsername = userProfile?.username || userProfile?.telegramUsername || 'user';
  const displayUsername = rawUsername.startsWith('@') ? rawUsername : `@${rawUsername}`;

  const displayedTokens = ['GRMF', 'GRAM', 'USDT', 'NOT', 'DOGS', 'HMSTR']
    .map(symbol => TOKENS.find(t => t.symbol === symbol))
    .filter(Boolean) as typeof TOKENS;

  const realBalances = userProfile?.realBalances || { GRMF: 0 };

  const getTokenBalance = (symbol: string) => {
    const realVal = realBalances[symbol] || 0;
    const betaVal = balances[symbol] || 0;
    return Math.max(realVal, betaVal);
  };

  const totalXp = getUserTotalXp(userProfile);
  const levelInfo = getUserLevelInfo(totalXp);
  const { currentRank, nextRank, isMaxLevel, progressPercentage, xpCurrentLevel, xpNeededForNext } = levelInfo;

  const inviteCount = Math.max(
    Number(userProfile?.referralsCount) || 0,
    Number(userProfile?.inviteCount) || 0,
    Array.isArray(userProfile?.invitedUsers) ? userProfile.invitedUsers.length : 0
  );
  // Strictly count ONLY new friends invited during the 3 USDT offer (existing referrals are not counted)
  const usdtOfferProgress = Math.min(5, Math.max(0, Number(userProfile?.usdtOffer5NewCount) || 0));
  const usdtOfferBalance = Math.max(0, Number(userProfile?.usdtOfferBalance) || 0);
  const isUsdtOfferClaimed =
    userProfile?.taskProgress?.usdt_invite_5_offer?.status === 'claimed' ||
    Boolean(userProfile?.usdtOffer5Claimed);

  const realGrmf = userProfile?.realBalances?.GRMF || 0;
  const taskProgress = userProfile?.taskProgress || {};
  const completedTasksCount = Object.values(taskProgress).filter((t: any) => t?.status === 'completed' || t?.status === 'claimed').length;
  const claimedMap = userProfile?.claimedAchievements || {};

  const checkUnlocked = [
    { id: 'welcome', unlocked: true },
    { id: 'wallet_connected', unlocked: !!userProfile?.walletAddress },
    { id: 'invite_1', unlocked: inviteCount >= 1 },
    { id: 'invite_5', unlocked: inviteCount >= 5 },
    { id: 'invite_10', unlocked: inviteCount >= 10 },
    { id: 'task_master', unlocked: completedTasksCount >= 1 },
    { id: 'grmf_50', unlocked: realGrmf >= 50 },
    { id: 'grmf_200', unlocked: realGrmf >= 200 },
  ];

  const readyCount = checkUnlocked.filter(item => item.unlocked && !claimedMap[item.id]).length;

  const closeAllProfileSheets = () => {
    setIsAchievementsOpen(false);
    setIsRanksOpen(false);
    setIsWhitepaperOpen(false);
    setIsPrivacyOpen(false);
    setSelectedToken(null);
    setIsUsdtWithdrawOpen(false);
  };

  const openRanksSheet = () => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setIsRanksOpen(true);
  };

  const openAchievementsSheet = () => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setIsAchievementsOpen(true);
  };

  const openWhitepaperSheet = () => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setIsWhitepaperOpen(true);
  };

  const openPrivacySheet = () => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setIsPrivacyOpen(true);
  };

  const openTokenSheet = (token: Token) => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setSelectedToken(token);
  };

  const openUsdtWithdrawSheet = () => {
    triggerHaptic('light');
    closeAllProfileSheets();
    setIsUsdtWithdrawOpen(true);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 pb-8"
    >
      {/* Profile Identity Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs flex items-center gap-4">
        <div className="relative shrink-0">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200/80">
            {userProfile?.photoUrl ? (
              <img src={userProfile.photoUrl} alt="Profile" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              <User className="w-8 h-8 text-[#0088CC]" />
            )}
          </div>
          {currentRank.imageUrl && (
            <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-white rounded-full p-0.5 shadow-sm border border-slate-100 flex items-center justify-center">
              <img src={currentRank.imageUrl} alt={currentRank.name} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold text-slate-900 tracking-tight truncate">
            {displayUsername}
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
            <span className="font-bold text-slate-700">Level {currentRank.level}</span>
            <span className="text-slate-300">·</span>
            <span>{currentRank.name}</span>
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-[#0088CC] font-bold">{totalXp.toLocaleString()} XP</span>
          </p>
        </div>
      </div>

      {/* Tether USDT Green Referral Offer Balance & Withdraw Card */}
      <div className="bg-gradient-to-br from-[#0E7A5F] via-[#0B664F] to-[#084B3A] text-white rounded-3xl p-5 border border-emerald-400/30 shadow-md relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-[#26A17B]/30 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white p-1.5 shadow-sm flex items-center justify-center shrink-0">
              <img
                src={USDT_LOGO_URL}
                alt="USDT"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-extrabold text-emerald-200 block">
                USDT Referral Offer Vault
              </span>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums mt-0.5">
                <span className="text-2xl font-extrabold text-white tracking-tight">
                  {usdtOfferBalance.toFixed(2)}
                </span>
                <span className="text-xs font-extrabold text-emerald-200">
                  USDT
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openUsdtWithdrawSheet}
            className="shrink-0 min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 text-[#0B664F] font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Withdraw</span>
          </button>
        </div>

        {/* Bottom Status Bar inside the Green Card */}
        <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-emerald-100 font-medium">
            <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              New Referrals:{' '}
              <strong className="font-mono tabular-nums text-white font-extrabold">
                {usdtOfferProgress}/5
              </strong>
            </span>
          </div>

          {!isUsdtOfferClaimed && onOpenUsdtOfferSheet ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenUsdtOfferSheet();
              }}
              className="text-[11px] font-extrabold text-emerald-200 hover:text-white underline cursor-pointer"
            >
              {usdtOfferProgress >= 5 ? 'Claim +3.00 USDT' : 'View 3 USDT Offer'}
            </button>
          ) : (
            <span className="text-[11px] font-bold text-emerald-200">
              {isUsdtOfferClaimed ? '+3.00 USDT Unlocked' : 'Reward: 3.00 USDT'}
            </span>
          )}
        </div>
      </div>

      {/* Rank & XP Progression Card */}
      <div 
        onClick={openRanksSheet}
        className="bg-slate-900 text-white rounded-3xl p-5 shadow-md cursor-pointer hover:bg-slate-900/95 transition-all group active:scale-[0.99]"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            {currentRank.imageUrl ? (
              <img src={currentRank.imageUrl} alt={currentRank.name} referrerPolicy="no-referrer" className="w-9 h-9 object-contain shrink-0" />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-base shrink-0">
                {currentRank.badgeIcon}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-amber-400">
                  Level {currentRank.level} · {currentRank.name}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium line-clamp-1 mt-0.5">
                {currentRank.description}
              </p>
            </div>
          </div>

          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>

        <div className="space-y-1.5">
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercentage}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className={`h-full rounded-full bg-gradient-to-r ${currentRank.color}`}
            />
          </div>

          <div className="flex justify-between items-center text-[11px] text-slate-400 font-medium">
            <span className="flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>Next: {nextRank.name}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              {isMaxLevel ? 'Max Level Reached' : `${xpCurrentLevel.toLocaleString()} / ${xpNeededForNext.toLocaleString()} XP`}
            </span>
          </div>
        </div>
      </div>

      {/* Unified Global Assets Ledger (Tap any token to open 50% Action Sheet) */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-extrabold text-slate-900">Portfolio Balances</h2>
          </div>
          <span className="text-xs text-slate-400 font-medium">Tap asset to manage</span>
        </div>

        <div className="divide-y divide-slate-100 -mx-2">
          {displayedTokens.map(token => {
            const balance = getTokenBalance(token.symbol);
            const value = (balance * (token.priceUsd || 0)).toFixed(2);

            return (
              <button
                key={token.id}
                type="button"
                onClick={() => openTokenSheet(token)}
                className="w-full min-h-[56px] px-2 py-3 first:pt-2 last:pb-2 flex items-center justify-between hover:bg-slate-50/90 rounded-2xl transition-all active:scale-[0.99] cursor-pointer text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border border-slate-200/60 shrink-0 ${token.iconBg}`}>
                    {token.iconUrl ? (
                      <img src={token.iconUrl} alt={token.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-white font-bold text-xs">{token.symbol[0]}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-900 font-bold text-xs block group-hover:text-[#0088CC] transition-colors">
                      {token.name}
                    </span>
                    <span className="text-slate-400 text-[11px] font-medium">
                      {token.symbol}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-slate-900 font-extrabold text-xs block">{balance.toLocaleString()}</span>
                    <span className="text-[11px] font-medium text-slate-400">
                      ${value}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Navigation Menu */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        <HomeScreenShortcutMenuItem />
        <TelegramWriteAccessMenuItem userProfile={userProfile} />
        <MenuRow 
          icon={<Star className="w-4 h-4 text-amber-500" />} 
          label="Wealth Tiers & Ranks" 
          meta={`Level ${currentRank.level}`}
          onClick={openRanksSheet}
        />
        <MenuRow 
          icon={<Trophy className="w-4 h-4 text-[#0088CC]" />} 
          label="Achievements" 
          meta={readyCount > 0 ? `${readyCount} Claimable` : 'Milestones'}
          highlightMeta={readyCount > 0}
          onClick={openAchievementsSheet}
        />
        <MenuRow 
          icon={<FileText className="w-4 h-4 text-indigo-500" />} 
          label="Protocol Whitepaper" 
          meta="v3.2 • Official"
          onClick={openWhitepaperSheet}
        />
        <MenuRow 
          icon={<Scale className="w-4 h-4 text-emerald-600" />} 
          label="Privacy Policy & Risk Charter" 
          meta="EN • AR • RU • FA"
          onClick={openPrivacySheet}
        />
        {isAdmin && (
          <MenuRow 
            icon={<Shield className="w-4 h-4 text-rose-500" />} 
            label="Admin Console" 
            meta="System Owner"
            onClick={() => {
              triggerHaptic('light');
              onOpenAdmin?.();
            }}
          />
        )}
      </div>

      <UsdtOfferWithdrawSheet
        isOpen={isUsdtWithdrawOpen}
        availableUsdt={usdtOfferBalance}
        userProfile={userProfile}
        onClose={() => setIsUsdtWithdrawOpen(false)}
      />

      <TokenAssetSheet
        token={selectedToken}
        balance={selectedToken ? getTokenBalance(selectedToken.symbol) : 0}
        userProfile={userProfile}
        onClose={() => setSelectedToken(null)}
        onSwapToken={(symbol) => {
          setSelectedToken(null);
          onSelectTokenForSwap?.(symbol);
        }}
      />

      <RanksModal
        isOpen={isRanksOpen}
        onClose={() => setIsRanksOpen(false)}
        userProfile={userProfile}
      />

      <AchievementsModal 
        isOpen={isAchievementsOpen} 
        onClose={() => setIsAchievementsOpen(false)} 
        userProfile={userProfile} 
      />

      <WhitepaperModal
        isOpen={isWhitepaperOpen}
        onClose={() => setIsWhitepaperOpen(false)}
      />

      <PrivacyPolicyModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />
    </motion.div>
  );
};

const MenuRow = ({ icon, label, meta, highlightMeta, onClick }: { icon: React.ReactNode, label: string, meta?: string, highlightMeta?: boolean, onClick?: () => void }) => (
  <button 
    onClick={onClick}
    className="min-h-[52px] flex items-center justify-between px-5 py-3.5 bg-white hover:bg-slate-50/80 transition-colors cursor-pointer w-full text-left"
  >
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <span className="text-xs font-bold text-slate-900">{label}</span>
    </div>
    <div className="flex items-center gap-2">
      {meta && (
        <span className={`text-xs font-semibold ${highlightMeta ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}>
          {meta}
        </span>
      )}
      <ChevronRight className="w-4 h-4 text-slate-300" />
    </div>
  </button>
);
