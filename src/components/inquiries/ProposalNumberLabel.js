/** Human-friendly reference for support and lookup (e.g. Proposal #1042). */
export default function ProposalNumberLabel({ number, className = "" }) {
  if (number == null || number === "") return null;
  return (
    <p className={`text-[11px] font-medium text-[var(--gray-400)] tabular-nums ${className}`}>
      Proposal #{number}
    </p>
  );
}