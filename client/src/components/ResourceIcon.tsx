import React from 'react';

/**
 * Premium TerrAPS (One Point Solutions for Terraform) Concept C — Apex Stack Logo
 * Bottom White foundation, Middle Yellow platform, Top Red apex + Corner Spark
 * Animates sequentially into the final stacked logo on load.
 */
export const StudioLogo: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg
    viewBox="0 0 512 512"
    fill="none"
    className={`terraps-logo-anim transition-transform duration-300 hover:scale-105 ${className}`}
    aria-hidden="true"
  >
    <rect width="512" height="512" rx="112" fill="#09090B" />
    <rect x="8" y="8" width="496" height="496" rx="104" stroke="#EF4444" strokeOpacity="0.6" strokeWidth="6" />
    {/* Layer 1: Crisp White Foundation */}
    <path d="M96 346L256 266L416 346L256 426L96 346Z" fill="#FFFFFF" className="apex-layer-1" />
    {/* Layer 2: Electric Yellow Middle Platform */}
    <path d="M124 256L256 190L388 256L256 322L124 256Z" fill="#FACC15" className="apex-layer-2" />
    {/* Layer 3: Crimson Red Top Apex */}
    <path d="M156 168L256 96L356 168L256 218L156 168Z" fill="#EF4444" className="apex-layer-3" />
    {/* Corner Yellow Spark */}
    <circle cx="408" cy="108" r="20" fill="#FACC15" className="apex-spark" />
  </svg>
);

/**
 * Cloud / Azure-style resource icons matched by variable name.
 */
export const ResourceIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-4 h-4',
}) => {
  const n = name.toLowerCase().replace(/-/g, '_');

  // Resource Group (Azure Cyan Cube)
  if (/resource_group|rg/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 2L21 7V17L12 22L3 17V7L12 2Z" fill="#0078D4" fillOpacity="0.16" stroke="#0078D4" strokeWidth="1.8" />
        <path d="M12 12L21 7M12 12V22M12 12L3 7" stroke="#0078D4" strokeWidth="1.8" />
      </svg>
    );
  }

  // Virtual Network / VPC (Azure VNet <-->)
  if (/virtual_network|vnet|vpc/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="3" fill="#0EA5E9" fillOpacity="0.14" stroke="#0284C7" strokeWidth="1.7" />
        <path d="M8.5 9L5.5 12L8.5 15M15.5 9L18.5 12L15.5 15M9.5 12H14.5" stroke="#0284C7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Subnet
  if (/subnet/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="2" fill="#06B6D4" fillOpacity="0.2" stroke="#0891B2" strokeWidth="1.7" />
        <rect x="13" y="13" width="8" height="8" rx="2" fill="#06B6D4" fillOpacity="0.2" stroke="#0891B2" strokeWidth="1.7" />
        <path d="M11 7H17V13" stroke="#0891B2" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  // Virtual Machine / Compute
  if (/virtual_machine|vm|ec2|compute/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" fill="#3B82F6" fillOpacity="0.16" stroke="#2563EB" strokeWidth="1.8" />
        <path d="M8 20H16M12 16V20" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12 7.5L15 9.2V12.5L12 14.2L9 12.5V9.2L12 7.5Z" fill="#2563EB" />
      </svg>
    );
  }

  // NSG / Security / Firewall
  if (/nsg|security|firewall/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 2L19 5V11C19 16 15.8 19.8 12 21.5C8.2 19.8 5 16 5 11V5L12 2Z" fill="#10B981" fillOpacity="0.16" stroke="#059669" strokeWidth="1.8" />
        <path d="M9.5 12L11.2 13.7L14.8 10" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Private DNS Zone
  if (/dns/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="#8B5CF6" fillOpacity="0.15" stroke="#7C3AED" strokeWidth="1.8" />
        <path d="M3.5 12H20.5M12 3C14.5 5.5 15.5 8.5 15.5 12C15.5 15.5 14.5 18.5 12 21C9.5 18.5 8.5 15.5 8.5 12C8.5 8.5 9.5 5.5 12 3Z" stroke="#7C3AED" strokeWidth="1.5" />
      </svg>
    );
  }

  // PostgreSQL / Database
  if (/postgres|psql|sql|database|db|redis/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <ellipse cx="12" cy="6" rx="7.5" ry="3" fill="#2563EB" fillOpacity="0.2" stroke="#2563EB" strokeWidth="1.8" />
        <path d="M4.5 6V18C4.5 19.66 7.86 21 12 21C16.14 21 19.5 19.66 19.5 18V6" stroke="#2563EB" strokeWidth="1.8" />
        <path d="M4.5 12C4.5 13.66 7.86 15 12 15C16.14 15 19.5 13.66 19.5 12" stroke="#2563EB" strokeWidth="1.6" />
      </svg>
    );
  }

  // Storage Account / Blob
  if (/storage|blob|file_share/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2.5" fill="#10B981" fillOpacity="0.16" stroke="#059669" strokeWidth="1.8" />
        <path d="M3 10H21M7 15H17" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // Private Endpoint / Public IP
  if (/private_endpoint|public_ip/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="7" cy="12" r="3.5" fill="#0EA5E9" fillOpacity="0.2" stroke="#0284C7" strokeWidth="1.8" />
        <circle cx="17" cy="12" r="3.5" fill="#10B981" fillOpacity="0.2" stroke="#059669" strokeWidth="1.8" />
        <path d="M10.5 12H13.5" stroke="#0284C7" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // Log Analytics / Monitor
  if (/log_analytics|monitor|insights/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="3" fill="#6366F1" fillOpacity="0.15" stroke="#4F46E5" strokeWidth="1.8" />
        <path d="M7 16V12M12 16V8M17 16V10" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // Web App / App Service / Load Balancer / App Gateway
  if (/webapp|app_service|function|lb|load_balancer|gateway/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="#0EA5E9" fillOpacity="0.16" stroke="#0284C7" strokeWidth="1.8" />
        <path d="M7 15L10.5 9L13.5 13L17 8.5" stroke="#0284C7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Key Vault / Secrets
  if (/key_vault|secret|vault|kms/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="8.5" cy="12" r="4" fill="#F59E0B" fillOpacity="0.2" stroke="#D97706" strokeWidth="1.8" />
        <path d="M12.5 12H21M18 12V15M20.5 12V14" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // Tags
  if (/tag/.test(n)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M3 12V4H11L20 13L12 21L3 12Z" fill="#EC4899" fillOpacity="0.15" stroke="#DB2777" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="7.5" cy="8.5" r="1.2" fill="#DB2777" />
      </svg>
    );
  }

  // Project / Location / Environment / Generic Scalar
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" fill="#6366F1" fillOpacity="0.15" stroke="#6366F1" strokeWidth="1.8" />
      <path d="M8.5 12H15.5M12 8.5V15.5" stroke="#6366F1" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};
