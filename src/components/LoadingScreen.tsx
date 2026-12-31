import React from 'react';
import { motion } from 'framer-motion';
import { BRAND } from '../data/brand';

export const LoadingScreen: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050816] text-white"
      role="status"
      aria-label="Loading NEXTRA AI"
    >
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative flex items-center justify-center"
      >
        <div className="w-24 h-24 rounded-full border-2 border-[#D6B36A]/45 flex items-center justify-center shadow-2xl shadow-[#168BFF]/30 relative">
          <div className="absolute inset-0 rounded-full border-t-2 border-[#168BFF] animate-spin" />
          <span className="font-display text-2xl font-extrabold tracking-tight bg-gradient-to-r from-[#D6B36A] via-white to-[#4DA3FF] bg-clip-text text-transparent">
            NA
          </span>
        </div>
      </motion.div>
      <h1 className="font-display text-2xl font-extrabold tracking-tight mt-6">
        {BRAND.name}
      </h1>
      <p className="text-xs tracking-[0.22em] text-slate-400 mt-1">
        {BRAND.tagline}
      </p>
      <div className="w-40 h-0.5 bg-white/10 rounded-full overflow-hidden mt-6">
        <motion.div
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
          className="h-full w-1/2 bg-gradient-to-r from-[#168BFF] via-[#793CFF] to-[#D6B36A]"
        />
      </div>
    </motion.div>
  );
};
