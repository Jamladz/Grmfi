import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  Droplets,
  Lock,
  Unlock,
  Flame,
  TrendingUp,
  Plus,
  Minus,
  CheckCircle2,
  X,
  Zap,
  Coins,
  Award,
  Clock,
  ShieldAlert
} from 'lucide-react';
import { useTonConnectUI } from '@tonconnect/ui-react';
import { toNano } from '@ton/core';
import { doc, setDoc, serverTimestamp, collection } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { TOKENS, POOLS } from '../data/tokens';
import { Token, Pool, WalletState } from '../types';
import { SwapCard } from './SwapCard';
import { triggerHaptic } from '../lib/telegram';
import { grantReward } from '../lib/rewardsEngine';

export type DexSubTab = 'swap' | 'pools' | 'stake';

const TREASURY_ADDRESS = 'UQAJcp9v_CqgdqHmAjs8sZRs0UPkQgZBuWct2AfMBJfgP6QS';
const EARLY_UNSTAKE_FEE_TON = '1'; // 1.00 TON required to cancel/unstake before lock duration ends
const DAY_MS = 24 * 60 * 60 * 1000;

interface DexHubViewProps {
  fromToken: Token;
  toToken: Token;
  fromAmount: string;
  setFromAmount: (val: string) => void;
  toAmount: string;
  onFlipTokens: () => void;
  onOpenFromTokenSelect: () => void;
  onOpenToTokenSelect: () => void;
  onOpenSettings: () => void;
  onSwap: () => void;
  wallet: WalletState;
  onOpenConnectModal: () => void;
  slippage: number;
  userProfile: any;
  onUpdateBalancesAndProfile: (
    nextBalances: Record<string, number>,
    extraProfileFields?: Record<string, any>
  ) => void;
  onSelectPairForSwap?: (tokenA: Token, tokenB: Token) => void;
}

interface StakingVaultConfig {
  id: string;
  name: string;
  badge: string;
  lockLabel: string;
  durationDays: number;
  durationMs: number;
  apy: number;
  minStake: number;
  tgeBonusWeight: string;
  accentClass: string;
  badgeClass: string;
}

const STAKING_VAULTS: StakingVaultConfig[] = [
  {
    id: 'vault_flex',
    name: 'GRMF 7-Day Starter Vault',
    badge: '7-Day Lock · Free Maturity Exit',
    lockLabel: '7 Days Lock',
    durationDays: 7,
    durationMs: 7 * DAY_MS,
    apy: 65,
    minStake: 100,
    tgeBonusWeight: '+15% TGE Score Weight',
    accentClass: 'from-sky-500 to-[#0088CC]',
    badgeClass: 'bg-sky-50 text-[#0088CC] border-sky-200'
  },
  {
    id: 'vault_30d',
    name: 'GRMF 30-Day Turbo Vault',
    badge: '30-Day Lock · Daily Compound',
    lockLabel: '30 Days Lock',
    durationDays: 30,
    durationMs: 30 * DAY_MS,
    apy: 145,
    minStake: 500,
    tgeBonusWeight: '+40% TGE Score Weight',
    accentClass: 'from-emerald-500 to-teal-600',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  {
    id: 'vault_90d_whale',
    name: 'GRMF 90-Day Genesis Whale Vault',
    badge: '90-Day Lock · Tier-1 Priority',
    lockLabel: '90 Days Lock',
    durationDays: 90,
    durationMs: 90 * DAY_MS,
    apy: 320,
    minStake: 2000,
    tgeBonusWeight: '+120% TGE Score Weight',
    accentClass: 'from-indigo-500 to-purple-600',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200'
  }
];

interface UserPoolPosition {
  amountA: number;
  amountB: number;
  usdValue: number;
  lastUpdatedAt: number;
  lastClaimedAt: number;
  totalClaimedGrmf: number;
}

interface UserStakePosition {
  stakedGrmf: number;
  stakedAt: number;
  unlockAt?: number;
  lastClaimedAt: number;
  totalClaimedGrmf: number;
}

function formatLockCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '00d 00h 00m 00s';
  const totalSec = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

export const DexHubView: React.FC<DexHubViewProps> = ({
  fromToken,
  toToken,
  fromAmount,
  setFromAmount,
  toAmount,
  onFlipTokens,
  onOpenFromTokenSelect,
  onOpenToTokenSelect,
  onOpenSettings,
  onSwap,
  wallet,
  onOpenConnectModal,
  slippage,
  userProfile,
  onUpdateBalancesAndProfile,
  onSelectPairForSwap
}) => {
  const [tonConnectUI] = useTonConnectUI();
  const [subTab, setSubTab] = useState<DexSubTab>('swap');
  const [now, setNow] = useState<number>(() => Date.now());

  // Active sheet modals for Pool Liquidity & Staking
  const [activePoolModal, setActivePoolModal] = useState<{
    pool: Pool;
    mode: 'add' | 'remove';
  } | null>(null);
  const [poolInputA, setPoolInputA] = useState<string>('');
  const [poolInputB, setPoolInputB] = useState<string>('');

  const [activeStakeModal, setActiveStakeModal] = useState<{
    vault: StakingVaultConfig;
    mode: 'stake' | 'unstake';
  } | null>(null);
  const [stakeInput, setStakeInput] = useState<string>('');
  const [isPayingEarlyUnstake, setIsPayingEarlyUnstake] = useState(false);

  const [toastBanner, setToastBanner] = useState<string | null>(null);

  // Live 1-second clock for real-time accrued LP & Staking rewards and lock timers
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => {
      setToastBanner((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const grmfToken = TOKENS.find((t) => t.symbol === 'GRMF') || TOKENS[0];
  const userGrmfBalance = wallet.balances['GRMF'] || 0;

  // Hydrate persisted user LP positions & Staking positions
  const poolPositions: Record<string, UserPoolPosition> = userProfile?.dexPools || {};
  const stakePositions: Record<string, UserStakePosition> = userProfile?.dexStaking || {};

  // Helper to evaluate lock status for a staking position
  const getStakeLockState = (vault: StakingVaultConfig, pos?: UserStakePosition) => {
    if (!pos || pos.stakedGrmf <= 0) {
      return {
        isLocked: false,
        unlockAt: 0,
        remainingMs: 0,
        progressPct: 0,
        formattedRemaining: '00d 00h 00m 00s'
      };
    }
    const stakedAt = Number(pos.stakedAt) || now;
    const unlockAt = Number(pos.unlockAt) || stakedAt + vault.durationMs;
    const remainingMs = Math.max(0, unlockAt - now);
    const isLocked = remainingMs > 0;
    const elapsed = Math.max(0, now - stakedAt);
    const progressPct = Math.min(100, Math.max(2, (elapsed / vault.durationMs) * 100));

    return {
      isLocked,
      unlockAt,
      remainingMs,
      progressPct,
      formattedRemaining: formatLockCountdown(remainingMs)
    };
  };

  // Calculate pending LP reward in GRMF based on pool APR and elapsed time
  const getPendingPoolRewardGrmf = (pool: Pool, pos?: UserPoolPosition): number => {
    if (!pos || pos.usdValue <= 0) return 0;
    const anchorTs = pos.lastClaimedAt || pos.lastUpdatedAt || now;
    const elapsedSeconds = Math.max(0, (now - anchorTs) / 1000);
    const grmfEquivalent = pos.usdValue / (grmfToken.priceUsd || 0.004);
    const ratePerSecond = (pool.apr / 100) / (86400 * 7);
    return Number((grmfEquivalent * ratePerSecond * elapsedSeconds).toFixed(4));
  };

  // Calculate pending Staking reward in GRMF based on vault APY and elapsed time
  const getPendingStakeRewardGrmf = (vault: StakingVaultConfig, pos?: UserStakePosition): number => {
    if (!pos || pos.stakedGrmf <= 0) return 0;
    const anchorTs = pos.lastClaimedAt || pos.stakedAt || now;
    const elapsedSeconds = Math.max(0, (now - anchorTs) / 1000);
    const ratePerSecond = (vault.apy / 100) / (86400 * 7);
    return Number((pos.stakedGrmf * ratePerSecond * elapsedSeconds).toFixed(4));
  };

  // Summary metrics for Pools & Staking headers
  const totalProtocolTvlUsd = POOLS.reduce((sum, p) => sum + p.tvlUsd, 0);
  const myTotalLiquidityUsd = POOLS.reduce(
    (sum, p) => sum + (Number(poolPositions[p.id]?.usdValue) || 0),
    0
  );
  const myTotalPendingLpGrmf = POOLS.reduce(
    (sum, p) => sum + getPendingPoolRewardGrmf(p, poolPositions[p.id]),
    0
  );

  const myTotalStakedGrmf = STAKING_VAULTS.reduce(
    (sum, v) => sum + (Number(stakePositions[v.id]?.stakedGrmf) || 0),
    0
  );
  const myTotalPendingStakeGrmf = STAKING_VAULTS.reduce(
    (sum, v) => sum + getPendingStakeRewardGrmf(v, stakePositions[v.id]),
    0
  );

  const persistDexUpdate = async (
    nextBalances: Record<string, number>,
    nextPools: Record<string, UserPoolPosition>,
    nextStaking: Record<string, UserStakePosition>,
    xpBonus: number,
    sourceLabel: string
  ) => {
    const nowTs = Date.now();
    onUpdateBalancesAndProfile(nextBalances, {
      dexPools: nextPools,
      dexStaking: nextStaking
    });

    const targetId =
      userProfile?.id ||
      localStorage.getItem('grmf_persistent_doc_id') ||
      auth.currentUser?.uid;

    if (targetId) {
      try {
        await setDoc(
          doc(db, 'users', targetId),
          {
            betaBalances: nextBalances,
            realBalances: {
              ...(userProfile?.realBalances || {}),
              ...nextBalances
            },
            dexPools: nextPools,
            dexStaking: nextStaking,
            lastActiveAt: serverTimestamp(),
            lastActiveTimestamp: nowTs
          },
          { merge: true }
        );

        if (xpBonus > 0) {
          grantReward({
            userId: targetId,
            telegramId: userProfile?.telegramId,
            username: userProfile?.username || userProfile?.telegramUsername,
            firstName: userProfile?.firstName,
            source: sourceLabel,
            amount: 0,
            xp: xpBonus,
            balanceType: 'real'
          }).catch(() => {});
        }
      } catch (e) {
        console.warn('DEX state sync warning:', e);
      }
    }
  };

  // Handle Add / Remove Liquidity
  const handleConfirmPoolAction = async () => {
    if (!activePoolModal) return;
    const { pool, mode } = activePoolModal;
    const symA = pool.tokenA.symbol;
    const symB = pool.tokenB.symbol;
    const balA = wallet.balances[symA] || 0;
    const balB = wallet.balances[symB] || 0;
    const currentPos: UserPoolPosition = poolPositions[pool.id] || {
      amountA: 0,
      amountB: 0,
      usdValue: 0,
      lastUpdatedAt: Date.now(),
      lastClaimedAt: Date.now(),
      totalClaimedGrmf: 0
    };

    if (mode === 'add') {
      const amtA = parseFloat(poolInputA);
      const amtB = parseFloat(poolInputB);
      if (isNaN(amtA) || amtA <= 0 || isNaN(amtB) || amtB <= 0) return;
      if (amtA > balA || amtB > balB) return;

      triggerHaptic('success');
      const pendingReward = getPendingPoolRewardGrmf(pool, currentPos);
      const addedUsd = amtA * pool.tokenA.priceUsd + amtB * pool.tokenB.priceUsd;
      const nowTs = Date.now();

      const nextBalances = {
        ...wallet.balances,
        [symA]: Number(Math.max(0, balA - amtA).toFixed(6)),
        [symB]: Number(Math.max(0, balB - amtB).toFixed(6))
      };
      if (pendingReward > 0) {
        nextBalances.GRMF = Number(((nextBalances.GRMF || 0) + pendingReward).toFixed(4));
      }

      const nextPools: Record<string, UserPoolPosition> = {
        ...poolPositions,
        [pool.id]: {
          amountA: Number((currentPos.amountA + amtA).toFixed(6)),
          amountB: Number((currentPos.amountB + amtB).toFixed(6)),
          usdValue: Number((currentPos.usdValue + addedUsd).toFixed(2)),
          lastUpdatedAt: nowTs,
          lastClaimedAt: nowTs,
          totalClaimedGrmf: Number((currentPos.totalClaimedGrmf + pendingReward).toFixed(4))
        }
      };

      setActivePoolModal(null);
      setPoolInputA('');
      setPoolInputB('');
      showToast(`Liquidity added to ${symA}/${symB} Pool (+25 XP)`);
      await persistDexUpdate(nextBalances, nextPools, stakePositions, 25, `dex_add_lp_${pool.id}`);
    } else {
      if (currentPos.amountA <= 0 && currentPos.amountB <= 0) return;
      triggerHaptic('success');
      const pendingReward = getPendingPoolRewardGrmf(pool, currentPos);
      const nowTs = Date.now();

      const nextBalances = {
        ...wallet.balances,
        [symA]: Number(((wallet.balances[symA] || 0) + currentPos.amountA).toFixed(6)),
        [symB]: Number(((wallet.balances[symB] || 0) + currentPos.amountB).toFixed(6))
      };
      if (pendingReward > 0) {
        nextBalances.GRMF = Number(((nextBalances.GRMF || 0) + pendingReward).toFixed(4));
      }

      const nextPools: Record<string, UserPoolPosition> = {
        ...poolPositions,
        [pool.id]: {
          amountA: 0,
          amountB: 0,
          usdValue: 0,
          lastUpdatedAt: nowTs,
          lastClaimedAt: nowTs,
          totalClaimedGrmf: Number((currentPos.totalClaimedGrmf + pendingReward).toFixed(4))
        }
      };

      setActivePoolModal(null);
      showToast(
        `Withdrew ${symA}/${symB} Liquidity${pendingReward > 0 ? ` + ${pendingReward.toFixed(2)} GRMF yield` : ''}`
      );
      await persistDexUpdate(nextBalances, nextPools, stakePositions, 0, `dex_remove_lp_${pool.id}`);
    }
  };

  const handleClaimPoolYield = async (pool: Pool) => {
    const pos = poolPositions[pool.id];
    const pending = getPendingPoolRewardGrmf(pool, pos);
    if (!pos || pending < 0.01) return;

    triggerHaptic('success');
    const nowTs = Date.now();
    const nextBalances = {
      ...wallet.balances,
      GRMF: Number(((wallet.balances.GRMF || 0) + pending).toFixed(4))
    };
    const nextPools: Record<string, UserPoolPosition> = {
      ...poolPositions,
      [pool.id]: {
        ...pos,
        lastClaimedAt: nowTs,
        totalClaimedGrmf: Number(((pos.totalClaimedGrmf || 0) + pending).toFixed(4))
      }
    };

    showToast(`Claimed +${pending.toFixed(2)} GRMF from ${pool.tokenA.symbol}/${pool.tokenB.symbol} Pool`);
    await persistDexUpdate(nextBalances, nextPools, stakePositions, 15, `dex_claim_lp_${pool.id}`);
  };

  // Handle Stake / Unstake GRMF (Enforces 1 TON fee if unstaking before lock duration ends, or FREE after maturity)
  const handleConfirmStakeAction = async () => {
    if (!activeStakeModal || isPayingEarlyUnstake) return;
    const { vault, mode } = activeStakeModal;
    const amt = parseFloat(stakeInput);
    if (isNaN(amt) || amt <= 0) return;

    const nowTs = Date.now();
    const currentPos: UserStakePosition = stakePositions[vault.id] || {
      stakedGrmf: 0,
      stakedAt: nowTs,
      unlockAt: nowTs + vault.durationMs,
      lastClaimedAt: nowTs,
      totalClaimedGrmf: 0
    };

    if (mode === 'stake') {
      if (amt > userGrmfBalance || amt < vault.minStake) return;
      triggerHaptic('success');
      const pending = getPendingStakeRewardGrmf(vault, currentPos);

      const nextBalances = {
        ...wallet.balances,
        GRMF: Number(Math.max(0, userGrmfBalance - amt + pending).toFixed(4))
      };

      const nextStaking: Record<string, UserStakePosition> = {
        ...stakePositions,
        [vault.id]: {
          stakedGrmf: Number((currentPos.stakedGrmf + amt).toFixed(4)),
          stakedAt: nowTs,
          unlockAt: nowTs + vault.durationMs,
          lastClaimedAt: nowTs,
          totalClaimedGrmf: Number(((currentPos.totalClaimedGrmf || 0) + pending).toFixed(4))
        }
      };

      setActiveStakeModal(null);
      setStakeInput('');
      showToast(
        `Staked ${amt.toLocaleString()} GRMF for ${vault.durationDays} Days (+30 XP)`
      );
      await persistDexUpdate(nextBalances, poolPositions, nextStaking, 30, `dex_stake_${vault.id}`);
    } else {
      // Unstake Mode
      if (amt > currentPos.stakedGrmf) return;
      const lockState = getStakeLockState(vault, currentPos);

      // If lock period is still active, require 1.00 TON on-chain fee to break lock early
      if (lockState.isLocked) {
        if (!tonConnectUI.connected) {
          triggerHaptic('light');
          tonConnectUI.openModal();
          return;
        }

        setIsPayingEarlyUnstake(true);
        try {
          const tx = {
            validUntil: Math.floor(Date.now() / 1000) + 600,
            messages: [
              {
                address: TREASURY_ADDRESS,
                amount: toNano(EARLY_UNSTAKE_FEE_TON).toString()
              }
            ]
          };

          await tonConnectUI.sendTransaction(tx);

          // Record 1 TON early unstake fee transaction in Firestore
          const targetId =
            userProfile?.id ||
            localStorage.getItem('grmf_persistent_doc_id') ||
            auth.currentUser?.uid;
          if (targetId) {
            const feeTxId = `tx_early_unstake_${targetId}_${Date.now()}`;
            setDoc(
              doc(collection(db, 'transactions'), feeTxId),
              {
                id: feeTxId,
                userId: targetId,
                telegramId: userProfile?.telegramId ? String(userProfile.telegramId) : null,
                username: userProfile?.username || userProfile?.telegramUsername || 'User',
                source: `early_unstake_fee_${vault.id}`,
                amount: amt,
                tonPaid: 1,
                symbol: 'GRMF',
                timestamp: Date.now(),
                createdAt: serverTimestamp()
              },
              { merge: true }
            ).catch(() => {});
          }
        } catch (err) {
          console.warn('1 TON early unstake payment cancelled or failed:', err);
          triggerHaptic('error');
          setIsPayingEarlyUnstake(false);
          return;
        }
        setIsPayingEarlyUnstake(false);
      }

      // Execute Unstake (either after 1 TON early unlock payment or FREE after maturity)
      triggerHaptic('success');
      const pending = getPendingStakeRewardGrmf(vault, currentPos);
      const finishTs = Date.now();
      const remainingStaked = Number(Math.max(0, currentPos.stakedGrmf - amt).toFixed(4));

      const nextBalances = {
        ...wallet.balances,
        GRMF: Number((userGrmfBalance + amt + pending).toFixed(4))
      };

      const nextStaking: Record<string, UserStakePosition> = {
        ...stakePositions,
        [vault.id]: {
          stakedGrmf: remainingStaked,
          stakedAt: remainingStaked > 0 ? currentPos.stakedAt : finishTs,
          unlockAt: remainingStaked > 0 ? currentPos.unlockAt : 0,
          lastClaimedAt: finishTs,
          totalClaimedGrmf: Number(((currentPos.totalClaimedGrmf || 0) + pending).toFixed(4))
        }
      };

      setActiveStakeModal(null);
      setStakeInput('');
      showToast(
        lockState.isLocked
          ? `Early Unstake Complete (1 TON Paid): Returned ${amt.toLocaleString()} GRMF`
          : `Free Maturity Unstake Complete: Returned ${amt.toLocaleString()} GRMF`
      );
      await persistDexUpdate(nextBalances, poolPositions, nextStaking, 0, `dex_unstake_${vault.id}`);
    }
  };

  const handleClaimStakeReward = async (vault: StakingVaultConfig) => {
    const pos = stakePositions[vault.id];
    const pending = getPendingStakeRewardGrmf(vault, pos);
    if (!pos || pending < 0.01) return;

    triggerHaptic('success');
    const nowTs = Date.now();
    const nextBalances = {
      ...wallet.balances,
      GRMF: Number(((wallet.balances.GRMF || 0) + pending).toFixed(4))
    };
    const nextStaking: Record<string, UserStakePosition> = {
      ...stakePositions,
      [vault.id]: {
        ...pos,
        lastClaimedAt: nowTs,
        totalClaimedGrmf: Number(((pos.totalClaimedGrmf || 0) + pending).toFixed(4))
      }
    };

    showToast(`Claimed +${pending.toFixed(2)} GRMF staking yield (+15 XP)`);
    await persistDexUpdate(nextBalances, poolPositions, nextStaking, 15, `dex_claim_stake_${vault.id}`);
  };

  return (
    <div className="w-full max-w-[460px] mx-auto flex flex-col gap-3.5 pb-4">
      {/* Top 3-Segment Institutional Switcher: Swap • Pools • Stake */}
      <div className="bg-white border border-slate-200/85 rounded-2xl p-1.5 shadow-2xs grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setSubTab('swap');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'swap'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Swap</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setSubTab('pools');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'pools'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" />
          <span>Pools</span>
          <span
            className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-md ${
              subTab === 'pools'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            184%
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setSubTab('stake');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'stake'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Stake</span>
          <span
            className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-md ${
              subTab === 'stake'
                ? 'bg-sky-500/25 text-sky-300'
                : 'bg-sky-50 text-[#0088CC]'
            }`}
          >
            320%
          </span>
        </button>
      </div>

      {/* Live Toast Feedback Banner */}
      <AnimatePresence>
        {toastBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="bg-emerald-600 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-between gap-2 shadow-md"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastBanner(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUB-TAB 1: SWAP */}
      {subTab === 'swap' && (
        <motion.div
          key="dex-sub-swap"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <SwapCard
            fromToken={fromToken}
            toToken={toToken}
            fromAmount={fromAmount}
            setFromAmount={setFromAmount}
            toAmount={toAmount}
            onFlipTokens={onFlipTokens}
            onOpenFromTokenSelect={onOpenFromTokenSelect}
            onOpenToTokenSelect={onOpenToTokenSelect}
            onOpenSettings={onOpenSettings}
            onSwap={onSwap}
            wallet={wallet}
            onOpenConnectModal={onOpenConnectModal}
            slippage={slippage}
          />

          {/* Quick DeFi Yield Teaser Strip under SwapCard */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-2xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200/70 text-[#0088CC] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-extrabold text-slate-900 block truncate">
                  Put Your Swapped Tokens to Work
                </span>
                <span className="text-[11px] text-slate-500 font-medium block truncate">
                  Earn up to 184% APR in Pools or 320% APY Staking GRMF
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSubTab('pools');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                Pools
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSubTab('stake');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#0088CC] hover:bg-[#0077B5] text-white text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                Stake
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* SUB-TAB 2: LIQUIDITY POOLS */}
      {subTab === 'pools' && (
        <motion.div
          key="dex-sub-pools"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {/* Institutional Liquidity Overview Banner */}
          <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-5 border border-slate-800 shadow-md relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-40 h-40 bg-[#0088CC]/20 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-400 bg-sky-500/15 border border-sky-400/25 px-2.5 py-0.5 rounded-lg">
                  <Droplets className="w-3 h-3" />
                  <span>AMM Liquidity Pools · 0.30% LP Fee Share</span>
                </span>
                <h2 className="text-base font-extrabold text-white mt-1.5">
                  Provide Liquidity & Earn GRMF Yield
                </h2>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-2 pt-3 border-t border-slate-800">
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">Protocol TVL</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-white mt-0.5 block">
                  ${(totalProtocolTvlUsd / 1000000).toFixed(2)}M
                </span>
              </div>
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">My Liquidity</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-sky-400 mt-0.5 block">
                  ${myTotalLiquidityUsd.toFixed(2)}
                </span>
              </div>
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">Unclaimed LP</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-emerald-400 mt-0.5 block">
                  +{myTotalPendingLpGrmf.toFixed(2)} GRMF
                </span>
              </div>
            </div>
          </div>

          {/* Pool Cards List */}
          <div className="space-y-2.5">
            {POOLS.map((pool) => {
              const pos = poolPositions[pool.id];
              const hasPosition = Boolean(pos && pos.usdValue > 0);
              const pendingReward = getPendingPoolRewardGrmf(pool, pos);
              const balA = wallet.balances[pool.tokenA.symbol] || 0;
              const balB = wallet.balances[pool.tokenB.symbol] || 0;

              return (
                <div
                  key={pool.id}
                  className={`bg-white rounded-3xl p-4 border transition-all shadow-2xs space-y-3 ${
                    hasPosition
                      ? 'border-[#0088CC]/50 ring-2 ring-[#0088CC]/10'
                      : 'border-slate-200/85'
                  }`}
                >
                  {/* Pair Header & APR Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center -space-x-2">
                        <div
                          className={`w-9 h-9 rounded-full ${pool.tokenA.iconBg} flex items-center justify-center font-bold text-xs text-white border-2 border-white shadow-2xs overflow-hidden`}
                        >
                          {pool.tokenA.iconUrl ? (
                            <img
                              src={pool.tokenA.iconUrl}
                              alt={pool.tokenA.symbol}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            pool.tokenA.symbol.slice(0, 3)
                          )}
                        </div>
                        <div
                          className={`w-9 h-9 rounded-full ${pool.tokenB.iconBg} flex items-center justify-center font-bold text-xs text-white border-2 border-white shadow-2xs overflow-hidden`}
                        >
                          {pool.tokenB.iconUrl ? (
                            <img
                              src={pool.tokenB.iconUrl}
                              alt={pool.tokenB.symbol}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            pool.tokenB.symbol.slice(0, 3)
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            {pool.tokenA.symbol} / {pool.tokenB.symbol}
                          </h3>
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md">
                            0.3% Fee
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium">
                          Available: {balA.toLocaleString()} {pool.tokenA.symbol} ·{' '}
                          {balB.toLocaleString()} {pool.tokenB.symbol}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-xl text-xs font-extrabold font-mono shrink-0">
                      <Flame className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{pool.apr}% APR</span>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-2xl p-2.5 border border-slate-200/60 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Pool TVL</span>
                      <span className="font-extrabold font-mono text-slate-900">
                        ${(pool.tvlUsd / 1000000).toFixed(2)}M
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">24h Volume</span>
                      <span className="font-extrabold font-mono text-slate-900">
                        ${(pool.volume24hUsd / 1000000).toFixed(2)}M
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">My Liquidity</span>
                      <span className="font-extrabold font-mono text-[#0088CC]">
                        ${hasPosition ? pos.usdValue.toFixed(2) : '0.00'}
                      </span>
                    </div>
                  </div>

                  {/* Active LP Position & Live Yield Box */}
                  {hasPosition && (
                    <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold text-slate-500 uppercase block">
                          My Active LP Position & Accrued Yield
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 font-mono block mt-0.5">
                          {pos.amountA.toLocaleString()} {pool.tokenA.symbol} +{' '}
                          {pos.amountB.toLocaleString()} {pool.tokenB.symbol}
                        </span>
                        <span className="text-[11px] font-extrabold font-mono text-emerald-600 block mt-0.5">
                          +{pendingReward.toFixed(4)} GRMF Earned
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={pendingReward < 0.01}
                          onClick={() => handleClaimPoolYield(pool)}
                          className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-extrabold cursor-pointer transition-all"
                        >
                          Claim Yield
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setActivePoolModal({ pool, mode: 'remove' });
                          }}
                          className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 text-xs font-bold cursor-pointer transition-colors"
                          title="Withdraw Liquidity"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Actions Row */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setPoolInputA('');
                        setPoolInputB('');
                        setActivePoolModal({ pool, mode: 'add' });
                      }}
                      className="flex-1 min-h-[42px] py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{hasPosition ? 'Add More Liquidity' : 'Add Liquidity'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onSelectPairForSwap?.(pool.tokenA, pool.tokenB);
                        setSubTab('swap');
                      }}
                      className="min-h-[42px] px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer shrink-0"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Swap Pair</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* SUB-TAB 3: GRMF STAKING VAULTS */}
      {subTab === 'stake' && (
        <motion.div
          key="dex-sub-stake"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {/* Institutional Staking Summary Header */}
          <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-5 border border-slate-800 shadow-md relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-40 h-40 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 rounded-lg">
                  <Lock className="w-3 h-3" />
                  <span>Time-Locked Yield Vaults · Free at Maturity</span>
                </span>
                <h2 className="text-base font-extrabold text-white mt-1.5">
                  Stake GRMF & Compound Daily Rewards
                </h2>
                <p className="text-[11px] text-slate-300 font-medium mt-0.5">
                  Withdraw <strong className="text-emerald-400">100% FREE</strong> when the lock timer ends, or pay{' '}
                  <strong className="text-amber-300 font-mono">1.00 TON</strong> to unstake early anytime.
                </p>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-2 pt-3 border-t border-slate-800">
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">Available GRMF</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-white mt-0.5 block">
                  {userGrmfBalance.toLocaleString()}
                </span>
              </div>
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">Total Staked</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-sky-400 mt-0.5 block">
                  {myTotalStakedGrmf.toLocaleString()} GRMF
                </span>
              </div>
              <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
                <span className="text-[10px] text-slate-400 font-bold block">Live Yield</span>
                <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-emerald-400 mt-0.5 block">
                  +{myTotalPendingStakeGrmf.toFixed(2)} GRMF
                </span>
              </div>
            </div>
          </div>

          {/* Staking Vault Cards */}
          <div className="space-y-2.5">
            {STAKING_VAULTS.map((vault) => {
              const pos = stakePositions[vault.id];
              const stakedAmt = pos?.stakedGrmf || 0;
              const pendingReward = getPendingStakeRewardGrmf(vault, pos);
              const lockState = getStakeLockState(vault, pos);

              return (
                <div
                  key={vault.id}
                  className={`bg-white rounded-3xl p-4 border transition-all shadow-2xs space-y-3 ${
                    stakedAmt > 0
                      ? 'border-emerald-500/50 ring-2 ring-emerald-500/10'
                      : 'border-slate-200/85'
                  }`}
                >
                  {/* Vault Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${vault.accentClass} text-white flex items-center justify-center shadow-xs shrink-0`}
                      >
                        <Coins className="w-5 h-5" />
                      </div>
                      <div>
                        <span
                          className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${vault.badgeClass}`}
                        >
                          {vault.badge}
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                          {vault.name}
                        </h3>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-lg font-extrabold font-mono text-emerald-600 block leading-none">
                        {vault.apy}% APY
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 block mt-1">
                        {vault.lockLabel}
                      </span>
                    </div>
                  </div>

                  {/* Vault Perks Strip */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl p-2.5 border border-slate-200/60 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="text-[11px] font-bold text-slate-700 truncate">
                        {vault.tgeBonusWeight}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-[11px] font-bold text-slate-600">
                        Early Exit: 1 TON · End: Free
                      </span>
                    </div>
                  </div>

                  {/* Active Staked Position Box with Lock Countdown */}
                  {stakedAmt > 0 && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-extrabold text-emerald-800 uppercase block">
                            Active Staked Balance & Live Yield
                          </span>
                          <span className="text-sm font-extrabold font-mono text-slate-900 block mt-0.5">
                            {stakedAmt.toLocaleString()} GRMF Staked
                          </span>
                          <span className="text-xs font-extrabold font-mono text-emerald-600 block mt-0.5">
                            +{pendingReward.toFixed(4)} GRMF Accrued
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={pendingReward < 0.01}
                            onClick={() => handleClaimStakeReward(vault)}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-extrabold cursor-pointer transition-all"
                          >
                            Claim Yield
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setStakeInput(String(stakedAmt));
                              setActiveStakeModal({ vault, mode: 'unstake' });
                            }}
                            className={`px-2.5 py-2 rounded-xl border text-[11px] font-extrabold cursor-pointer transition-colors flex items-center gap-1 ${
                              lockState.isLocked
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-white hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                            }`}
                          >
                            {lockState.isLocked ? (
                              <>
                                <Lock className="w-3 h-3 text-amber-600" />
                                <span>Unstake (1 TON)</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3 h-3 text-emerald-600" />
                                <span>Unstake (Free)</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Lock Countdown Status Bar */}
                      <div className="pt-2 border-t border-emerald-200/70 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          {lockState.isLocked ? (
                            <>
                              <span className="font-bold text-slate-700 flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600" />
                                <span>Free Unlock In:</span>
                              </span>
                              <span className="font-mono font-extrabold text-amber-700">
                                {lockState.formattedRemaining}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-extrabold text-emerald-700 flex items-center gap-1">
                                <Unlock className="w-3 h-3 text-emerald-600" />
                                <span>Lock Duration Completed!</span>
                              </span>
                              <span className="font-mono font-extrabold text-emerald-700">
                                Free Withdrawal Ready
                              </span>
                            </>
                          )}
                        </div>

                        <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden border border-emerald-200/60">
                          <div
                            className={`h-full rounded-full transition-all ${
                              lockState.isLocked ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${lockState.isLocked ? lockState.progressPct : 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Stake CTA Button */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setStakeInput('');
                      setActiveStakeModal({ vault, mode: 'stake' });
                    }}
                    className="w-full min-h-[42px] py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span>
                      {stakedAmt > 0 ? `Stake More GRMF (${vault.apy}% APY)` : `Stake GRMF (${vault.apy}% APY)`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* ADD / REMOVE LIQUIDITY BOTTOM SHEET MODAL */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activePoolModal && (
              <div className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center sm:p-4">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setActivePoolModal(null)}
                  className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs"
                />

                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
                  className="relative z-10 w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))] border-t sm:border border-slate-200 shadow-2xl space-y-4"
                >
                  <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0088CC] bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                        {activePoolModal.pool.apr}% APR Pool
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 mt-1">
                        {activePoolModal.mode === 'add' ? 'Add Liquidity' : 'Withdraw Liquidity'} ·{' '}
                        {activePoolModal.pool.tokenA.symbol}/{activePoolModal.pool.tokenB.symbol}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePoolModal(null)}
                      className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {activePoolModal.mode === 'add' ? (
                    <div className="space-y-3">
                      {/* Token A Input */}
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-700">
                            {activePoolModal.pool.tokenA.symbol} Deposit
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const maxA = wallet.balances[activePoolModal.pool.tokenA.symbol] || 0;
                              const ratio =
                                activePoolModal.pool.tokenA.priceUsd /
                                activePoolModal.pool.tokenB.priceUsd;
                              const maxB = wallet.balances[activePoolModal.pool.tokenB.symbol] || 0;
                              const safeA = Math.min(maxA, maxB / ratio);
                              const formattedA = Number(safeA.toFixed(4));
                              setPoolInputA(String(formattedA));
                              setPoolInputB(String(Number((formattedA * ratio).toFixed(4))));
                            }}
                            className="text-[11px] font-extrabold text-[#0088CC] hover:underline cursor-pointer"
                          >
                            Balance:{' '}
                            {(wallet.balances[activePoolModal.pool.tokenA.symbol] || 0).toLocaleString()}{' '}
                            (MAX)
                          </button>
                        </div>
                        <input
                          type="number"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={poolInputA}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPoolInputA(val);
                            const num = parseFloat(val);
                            if (!isNaN(num) && num > 0) {
                              const ratio =
                                activePoolModal.pool.tokenA.priceUsd /
                                activePoolModal.pool.tokenB.priceUsd;
                              setPoolInputB(String(Number((num * ratio).toFixed(4))));
                            } else {
                              setPoolInputB('');
                            }
                          }}
                          className="w-full bg-transparent text-xl font-extrabold font-mono text-slate-900 focus:outline-none"
                        />
                      </div>

                      {/* Token B Input */}
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-700">
                            {activePoolModal.pool.tokenB.symbol} Deposit (Auto-Paired)
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 font-mono">
                            Balance:{' '}
                            {(wallet.balances[activePoolModal.pool.tokenB.symbol] || 0).toLocaleString()}
                          </span>
                        </div>
                        <input
                          type="number"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={poolInputB}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPoolInputB(val);
                            const num = parseFloat(val);
                            if (!isNaN(num) && num > 0) {
                              const invRatio =
                                activePoolModal.pool.tokenB.priceUsd /
                                activePoolModal.pool.tokenA.priceUsd;
                              setPoolInputA(String(Number((num * invRatio).toFixed(4))));
                            } else {
                              setPoolInputA('');
                            }
                          }}
                          className="w-full bg-transparent text-xl font-extrabold font-mono text-slate-900 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={
                          !parseFloat(poolInputA) ||
                          !parseFloat(poolInputB) ||
                          parseFloat(poolInputA) >
                            (wallet.balances[activePoolModal.pool.tokenA.symbol] || 0) ||
                          parseFloat(poolInputB) >
                            (wallet.balances[activePoolModal.pool.tokenB.symbol] || 0)
                        }
                        onClick={handleConfirmPoolAction}
                        className="w-full min-h-[46px] py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs cursor-pointer transition-all"
                      >
                        {parseFloat(poolInputA) >
                          (wallet.balances[activePoolModal.pool.tokenA.symbol] || 0) ||
                        parseFloat(poolInputB) >
                          (wallet.balances[activePoolModal.pool.tokenB.symbol] || 0)
                          ? 'Insufficient Token Balance'
                          : `Confirm Liquidity Deposit (+25 XP)`}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500 font-semibold">Deposited Assets</span>
                          <span className="font-mono font-extrabold text-slate-900">
                            {poolPositions[activePoolModal.pool.id]?.amountA.toLocaleString()}{' '}
                            {activePoolModal.pool.tokenA.symbol} +{' '}
                            {poolPositions[activePoolModal.pool.id]?.amountB.toLocaleString()}{' '}
                            {activePoolModal.pool.tokenB.symbol}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 font-semibold">Accrued LP Yield</span>
                          <span className="font-mono font-extrabold text-emerald-600">
                            +
                            {getPendingPoolRewardGrmf(
                              activePoolModal.pool,
                              poolPositions[activePoolModal.pool.id]
                            ).toFixed(4)}{' '}
                            GRMF
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleConfirmPoolAction}
                        className="w-full min-h-[46px] py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs cursor-pointer transition-all"
                      >
                        Withdraw 100% Liquidity & Claim Yield
                      </button>
                    </div>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* STAKE / UNSTAKE GRMF BOTTOM SHEET MODAL */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeStakeModal &&
              (() => {
                const modalPos = stakePositions[activeStakeModal.vault.id];
                const modalLockState = getStakeLockState(activeStakeModal.vault, modalPos);

                return (
                  <div className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center sm:p-4">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => !isPayingEarlyUnstake && setActiveStakeModal(null)}
                      className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs"
                    />

                    <motion.div
                      initial={{ y: '100%' }}
                      animate={{ y: 0 }}
                      exit={{ y: '100%' }}
                      transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
                      className="relative z-10 w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))] border-t sm:border border-slate-200 shadow-2xl space-y-4"
                    >
                      <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />

                      <div className="flex items-center justify-between">
                        <div>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${activeStakeModal.vault.badgeClass}`}
                          >
                            {activeStakeModal.vault.apy}% APY · {activeStakeModal.vault.lockLabel}
                          </span>
                          <h3 className="text-base font-extrabold text-slate-900 mt-1">
                            {activeStakeModal.mode === 'stake' ? 'Stake GRMF' : 'Unstake GRMF'} ·{' '}
                            {activeStakeModal.vault.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          disabled={isPayingEarlyUnstake}
                          onClick={() => setActiveStakeModal(null)}
                          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-700">
                            {activeStakeModal.mode === 'stake'
                              ? 'GRMF Amount to Stake'
                              : 'GRMF to Unstake'}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-slate-500">
                            Available:{' '}
                            {activeStakeModal.mode === 'stake'
                              ? userGrmfBalance.toLocaleString()
                              : (modalPos?.stakedGrmf || 0).toLocaleString()}{' '}
                            GRMF
                          </span>
                        </div>

                        <input
                          type="number"
                          inputMode="decimal"
                          placeholder={`Min ${activeStakeModal.vault.minStake} GRMF`}
                          value={stakeInput}
                          onChange={(e) => setStakeInput(e.target.value)}
                          className="w-full bg-transparent text-2xl font-extrabold font-mono text-slate-900 focus:outline-none"
                        />

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                          <span className="text-[11px] font-semibold text-emerald-700">
                            {activeStakeModal.vault.tgeBonusWeight}
                          </span>
                          <div className="flex items-center gap-1">
                            {[25, 50, 75, 100].map((pct) => {
                              const maxPool =
                                activeStakeModal.mode === 'stake'
                                  ? userGrmfBalance
                                  : modalPos?.stakedGrmf || 0;
                              return (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() =>
                                    setStakeInput(
                                      String(
                                        pct === 100 ? maxPool : Math.floor((maxPool * pct) / 100)
                                      )
                                    )
                                  }
                                  className="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold font-mono text-slate-600 cursor-pointer"
                                >
                                  {pct === 100 ? 'MAX' : `${pct}%`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Lock Terms Disclosure Box */}
                      {activeStakeModal.mode === 'stake' ? (
                        <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
                            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Staking Lock Policy ({activeStakeModal.vault.durationDays} Days)</span>
                          </div>
                          <p className="text-[11px] text-amber-900/90 leading-relaxed font-medium">
                            Your staked tokens will be locked for{' '}
                            <strong className="font-extrabold">
                              {activeStakeModal.vault.durationDays} Days
                            </strong>
                            . Once the duration ends, you can withdraw your tokens + yield for{' '}
                            <strong className="text-emerald-700 font-extrabold">FREE (0 TON)</strong>.
                            Canceling or unstaking before the duration ends requires a{' '}
                            <strong className="font-mono font-extrabold">1.00 TON</strong> early-unlock fee.
                          </p>
                        </div>
                      ) : modalLockState.isLocked ? (
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>Early Unstake Fee Required (1.00 TON)</span>
                            </span>
                            <span className="font-mono font-extrabold text-amber-800 bg-white px-2 py-0.5 rounded-md border border-amber-200 text-[10.5px]">
                              {modalLockState.formattedRemaining}
                            </span>
                          </div>
                          <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
                            The {activeStakeModal.vault.durationDays}-day lock period has not ended yet. Wait until the timer reaches zero to withdraw for{' '}
                            <strong className="text-emerald-700 font-extrabold">FREE</strong>, or pay{' '}
                            <strong className="font-mono font-extrabold">1.00 TON</strong> now to unlock and withdraw immediately.
                          </p>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs flex items-center gap-2.5">
                          <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                          <p className="text-[11px] text-emerald-900 font-semibold leading-snug">
                            Lock period completed! You can now withdraw your staked GRMF and accrued yield for{' '}
                            <strong className="font-extrabold">100% FREE (0 TON)</strong>.
                          </p>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={
                          isPayingEarlyUnstake ||
                          !parseFloat(stakeInput) ||
                          parseFloat(stakeInput) <= 0 ||
                          (activeStakeModal.mode === 'stake' &&
                            (parseFloat(stakeInput) > userGrmfBalance ||
                              parseFloat(stakeInput) < activeStakeModal.vault.minStake)) ||
                          (activeStakeModal.mode === 'unstake' &&
                            parseFloat(stakeInput) > (modalPos?.stakedGrmf || 0))
                        }
                        onClick={handleConfirmStakeAction}
                        className={`w-full min-h-[46px] py-3 rounded-2xl font-extrabold text-xs cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                          activeStakeModal.mode === 'unstake' && modalLockState.isLocked
                            ? 'bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-400 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white'
                        }`}
                      >
                        {activeStakeModal.mode === 'stake' ? (
                          parseFloat(stakeInput) > userGrmfBalance ? (
                            <span>Insufficient GRMF Balance</span>
                          ) : parseFloat(stakeInput) < activeStakeModal.vault.minStake ? (
                            <span>Minimum Stake is {activeStakeModal.vault.minStake} GRMF</span>
                          ) : (
                            <span>
                              Confirm Stake for {activeStakeModal.vault.durationDays} Days ({activeStakeModal.vault.apy}% APY · +30 XP)
                            </span>
                          )
                        ) : modalLockState.isLocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {isPayingEarlyUnstake
                                ? 'Confirming 1.00 TON in Wallet...'
                                : wallet.isConnected
                                  ? 'Pay 1.00 TON to Unstake Early Now'
                                  : 'Connect TON Wallet & Pay 1.00 TON to Unstake'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Withdraw Staked GRMF & Yield for Free (0 TON)</span>
                          </>
                        )}
                      </button>
                    </motion.div>
                  </div>
                );
              })()}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
