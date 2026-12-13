// Same values as customers.customer_type in the database
export const CUSTOMER_TYPES = [
  { id: 'individual', label: 'Individual' },
  { id: 'company', label: 'Company' },
  { id: 'school', label: 'School' },
  { id: 'organization', label: 'Organization' },
];

// The type if it needs a name (company, school or organization), otherwise undefined
export const groupType = (id) => CUSTOMER_TYPES.find((t) => t.id === id && t.id !== 'individual');

export const customerTypeLabel = (id) => CUSTOMER_TYPES.find((t) => t.id === id)?.label || 'Type not set';
