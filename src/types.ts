/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'MASTER_ADMIN' | 'AGENT';

export interface MasterUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: 'MASTER_ADMIN';
  lastLogin?: string;
}

export interface Agent {
  id: string; // Auto Generated Agent ID like AGT1001
  name: string;
  mobile: string;
  email: string;
  passwordHash: string;
  salt: string;
  status: 'Active' | 'Inactive';
  balance: number;
  createdAt: string;
}

export interface WalletTransfer {
  id: string; // Transaction ID
  date: string;
  time: string;
  amount: number;
  agentId: string;
  agentName: string;
  status: 'Success' | 'Failed';
}

export interface Withdrawal {
  id: string; // Unique Transaction ID (e.g. TXN100001)
  date: string;
  time: string;
  agentId: string;
  agentName: string;
  customerName: string;
  mobile: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  amount: number;
  remarks: string;
  status: 'Pending' | 'Processing' | 'Success' | 'Failed';
  createdAt: string;
  utr?: string;
  paymentMode?: 'Bank Transfer' | 'IMPS' | 'NEFT' | 'RTGS';
  failureReason?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  activity: string;
  details: string;
  ipAddress: string;
}

export interface LoginLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  ipAddress: string;
  status: 'Success' | 'Failed';
  details: string;
}

export interface AppSettings {
  websiteName: string;
  contactDetails: string;
  themeMode: 'Light' | 'Dark';
  logoUrl?: string;
  brandColor: string;
}

export interface AppNotification {
  id: string;
  timestamp: string;
  recipientId: string; // 'all_masters', 'all_agents', or agent ID
  recipientRole: 'ALL' | 'MASTER_ADMIN' | 'AGENT';
  message: string;
  type: 'fund_added' | 'fund_transfer' | 'withdrawal_success' | 'withdrawal_failed' | 'password_changed' | 'agent_created' | 'info';
  read: boolean;
}

export interface MasterWallet {
  balance: number;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

export interface Beneficiary {
  id: string;
  agentId: string;
  mobile: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  dateAdded: string;
  status: 'Verified';
}

