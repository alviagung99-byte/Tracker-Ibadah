import React from 'react';

interface HabitQuickActionsProps {
  isTodaySelected: boolean;
  onJumpToday: () => void;
  onMarkAllWajib: () => void;
  onResetDay: () => void;
}

export const HabitQuickActions: React.FC<HabitQuickActionsProps> = ({
  isTodaySelected,
  onJumpToday,
  onMarkAllWajib,
  onResetDay,
}) => {
  return (
    <div className="quick-actions-bar">
      {!isTodaySelected && (
        <button type="button" onClick={onJumpToday} className="quick-btn is-accent">
          Hari Ini
        </button>
      )}
      <button type="button" onClick={onMarkAllWajib} className="quick-btn">
        ✓ Semua Wajib
      </button>
      <button type="button" onClick={onResetDay} className="quick-btn is-danger">
        ↺ Reset Hari
      </button>
    </div>
  );
};