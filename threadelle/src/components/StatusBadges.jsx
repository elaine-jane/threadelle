import Badge from './Badge';
import Icon from './Icon';

// Labels with an icon AND a word, so they do not depend on color alone.
const DESIGN = {
  pending: ['clock', 'Needs review'],
  approved: ['check', 'Approved'],
  rejected: ['close', 'Rejected'],
};

export function DesignBadge({ status }) {
  const [icon, text] = DESIGN[status];
  return (
    <Badge status={status}>
      <Icon name={icon} size={13} /> {text}
    </Badge>
  );
}

// due = what dueStatus(order) returns (null shows nothing)
export function DueBadge({ due }) {
  if (!due) return null;
  const overdue = due.kind === 'overdue';
  return (
    <Badge status={overdue ? 'rejected' : 'pending'}>
      <Icon name={overdue ? 'alert' : 'clock'} size={13} /> {due.text}
    </Badge>
  );
}

// Can this account sign in?
export function ActiveBadge({ active }) {
  return (
    <Badge status={active ? 'approved' : 'pending'}>
      <Icon name={active ? 'active' : 'inactive'} size={13} /> {active ? 'Active' : 'Deactivated'}
    </Badge>
  );
}

export function AlertBadge({ children }) {
  return (
    <Badge status="rejected">
      <Icon name="alert" size={13} /> {children}
    </Badge>
  );
}
