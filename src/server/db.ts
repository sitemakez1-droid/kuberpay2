/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  MasterUser,
  Agent,
  WalletTransfer,
  Withdrawal,
  ActivityLog,
  LoginLog,
  AppSettings,
  AppNotification,
  MasterWallet,
  Beneficiary
} from '../types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Interface for the entire database structure
interface DatabaseSchema {
  master_users: MasterUser[];
  agents: Agent[];
  master_wallet: MasterWallet;
  wallet_transfers: WalletTransfer[];
  withdrawals: Withdrawal[];
  activity_logs: ActivityLog[];
  login_logs: LoginLog[];
  settings: AppSettings;
  notifications: AppNotification[];
  beneficiaries?: Beneficiary[];
}

// Help create random ids
export function generateId(prefix: string): string {
  return `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

// Native crypto helper for passwords
export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}

// Safe JWT implementation using Node's crypto
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export function createToken(payload: object, expiresInHours = 24): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expiresInHours * 3600;
  const fullPayload = { ...payload, exp };
  const payloadBase64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payloadBase64}`)
    .digest('base64url');
  return `${header}.${payloadBase64}.${signature}`;
}

export function verifyToken(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (signature !== expectedSignature) return null;
    
    const decodedPayload = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decodedPayload.exp && Date.now() / 1000 > decodedPayload.exp) {
      return null; // Expired
    }
    return decodedPayload;
  } catch (e) {
    return null;
  }
}

// Default Seed Data
const defaultAdminSalt = generateSalt();
const defaultAgentSalt1 = generateSalt();
const defaultAgentSalt2 = generateSalt();

const INITIAL_DB: DatabaseSchema = {
  master_users: [
    {
      id: 'MSTR001',
      username: 'admin',
      email: 'admin@kuberpay.com',
      salt: defaultAdminSalt,
      passwordHash: hashPassword('admin123', defaultAdminSalt),
      role: 'MASTER_ADMIN',
    },
  ],
  agents: [
    {
      id: 'AGT1001',
      name: 'Rohan Sharma',
      mobile: '9876543210',
      email: 'rohan@kuberpay.com',
      salt: defaultAgentSalt1,
      passwordHash: hashPassword('agent123', defaultAgentSalt1),
      status: 'Active',
      balance: 150000,
      createdAt: '2026-07-15T10:00:00-07:00',
    },
    {
      id: 'AGT1002',
      name: 'Aarav Patel',
      mobile: '9876543211',
      email: 'aarav@kuberpay.com',
      salt: defaultAgentSalt2,
      passwordHash: hashPassword('agent123', defaultAgentSalt2),
      status: 'Active',
      balance: 75000,
      createdAt: '2026-07-18T14:30:00-07:00',
    },
    {
      id: 'AGT1003',
      name: 'Priya Singh',
      mobile: '9876543212',
      email: 'priya@kuberpay.com',
      salt: defaultAgentSalt1,
      passwordHash: hashPassword('agent123', defaultAgentSalt1),
      status: 'Inactive',
      balance: 0,
      createdAt: '2026-07-19T09:15:00-07:00',
    }
  ],
  master_wallet: {
    balance: 4850000, // 5,000,000 initially, minus 150,000 + 75,000 to agents
    updatedAt: '2026-07-18T14:30:00-07:00',
  },
  wallet_transfers: [
    {
      id: 'TRF98301',
      date: '2026-07-15',
      time: '10:05:00',
      amount: 150000,
      agentId: 'AGT1001',
      agentName: 'Rohan Sharma',
      status: 'Success'
    },
    {
      id: 'TRF98302',
      date: '2026-07-18',
      time: '14:35:00',
      amount: 75000,
      agentId: 'AGT1002',
      agentName: 'Aarav Patel',
      status: 'Success'
    }
  ],
  withdrawals: [
    {
      id: 'TXN10001',
      date: '2026-07-16',
      time: '11:20:00',
      agentId: 'AGT1001',
      agentName: 'Rohan Sharma',
      customerName: 'Sanjay Kumar',
      mobile: '9988776655',
      bankName: 'State Bank of India',
      accountHolderName: 'Sanjay Kumar',
      accountNumber: '12345678901',
      ifscCode: 'SBIN0001234',
      amount: 25000,
      remarks: 'Business Payout',
      status: 'Success',
      createdAt: '2026-07-16T11:20:00-07:00',
      paymentMode: 'IMPS',
      utr: 'KUBR837492018471'
    },
    {
      id: 'TXN10002',
      date: '2026-07-17',
      time: '15:45:00',
      agentId: 'AGT1001',
      agentName: 'Rohan Sharma',
      customerName: 'Rajesh Gupta',
      mobile: '9876123456',
      bankName: 'HDFC Bank',
      accountHolderName: 'Rajesh Gupta',
      accountNumber: '987654321012',
      ifscCode: 'HDFC0000123',
      amount: 10000,
      remarks: 'Salary Payout',
      status: 'Success',
      createdAt: '2026-07-17T15:45:00-07:00',
      paymentMode: 'Bank Transfer',
      utr: 'KUBR901847529381'
    },
    {
      id: 'TXN10003',
      date: '2026-07-19',
      time: '12:10:00',
      agentId: 'AGT1002',
      agentName: 'Aarav Patel',
      customerName: 'Sunita Sharma',
      mobile: '9123456789',
      bankName: 'ICICI Bank',
      accountHolderName: 'Sunita Sharma',
      accountNumber: '554433221100',
      ifscCode: 'ICIC0000456',
      amount: 15000,
      remarks: 'Medical Expense',
      status: 'Pending',
      createdAt: '2026-07-19T12:10:00-07:00',
      paymentMode: 'NEFT',
      utr: 'KUBR110293847562'
    },
    {
      id: 'TXN10004',
      date: '2026-07-20',
      time: '10:30:00',
      agentId: 'AGT1001',
      agentName: 'Rohan Sharma',
      customerName: 'Vikram Singh',
      mobile: '9345678901',
      bankName: 'Axis Bank',
      accountHolderName: 'Vikram Singh',
      accountNumber: '112233445566',
      ifscCode: 'UTIB0000789',
      amount: 5000,
      remarks: 'Vendor Payment',
      status: 'Failed',
      createdAt: '2026-07-20T10:30:00-07:00',
      paymentMode: 'RTGS',
      failureReason: 'IFSC Routing Failure or Beneficiary Account Frozen.'
    }
  ],
  activity_logs: [
    {
      id: 'LOG001',
      timestamp: '2026-07-15T10:00:00-07:00',
      userId: 'MSTR001',
      userName: 'admin',
      role: 'MASTER_ADMIN',
      activity: 'Database Seed',
      details: 'System initial DB seeded with default master and agents.',
      ipAddress: '127.0.0.1'
    }
  ],
  login_logs: [
    {
      id: 'LLG001',
      timestamp: '2026-07-15T10:01:00-07:00',
      userId: 'MSTR001',
      userName: 'admin',
      role: 'MASTER_ADMIN',
      ipAddress: '127.0.0.1',
      status: 'Success',
      details: 'Master Admin initial login'
    }
  ],
  settings: {
    websiteName: 'KUBER PAY',
    contactDetails: 'support@kuberpay.com | +91 1800-KUBER-PAY',
    themeMode: 'Light',
    brandColor: '#0B5ED7',
  },
  notifications: [
    {
      id: 'NOT001',
      timestamp: '2026-07-15T10:00:00-07:00',
      recipientId: 'all_masters',
      recipientRole: 'MASTER_ADMIN',
      message: 'Welcome to KUBER PAY. Your fintech dashboard is ready.',
      type: 'info',
      read: false
    }
  ],
  beneficiaries: []
};

// Database class that guarantees persistence
class Database {
  private state: DatabaseSchema;

  constructor() {
    this.state = { ...INITIAL_DB };
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf8');
        this.state = JSON.parse(fileContent);
        if (!this.state.beneficiaries) {
          this.state.beneficiaries = [];
        }
      } else {
        this.save();
      }
    } catch (e) {
      console.error('Failed to load database. Using in-memory fallback.', e);
    }
  }

  private save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (e) {
      console.error('Failed to save database state:', e);
    }
  }

  // Activity logger helper
  public logActivity(userId: string, userName: string, role: 'MASTER_ADMIN' | 'AGENT', activity: string, details: string, ip: string) {
    const log: ActivityLog = {
      id: generateId('LOG'),
      timestamp: new Date().toISOString(),
      userId,
      userName,
      role,
      activity,
      details,
      ipAddress: ip || '127.0.0.1'
    };
    this.state.activity_logs.unshift(log);
    // Limit logs to last 1000
    if (this.state.activity_logs.length > 1000) {
      this.state.activity_logs.pop();
    }
    this.save();
  }

  // Login logger helper
  public logLogin(userId: string, userName: string, role: 'MASTER_ADMIN' | 'AGENT', ip: string, status: 'Success' | 'Failed', details: string) {
    const log: LoginLog = {
      id: generateId('LLG'),
      timestamp: new Date().toISOString(),
      userId,
      userName,
      role,
      ipAddress: ip || '127.0.0.1',
      status,
      details
    };
    this.state.login_logs.unshift(log);
    if (this.state.login_logs.length > 500) {
      this.state.login_logs.pop();
    }
    this.save();
  }

  // Notification helper
  public createNotification(recipientId: string, role: 'ALL' | 'MASTER_ADMIN' | 'AGENT', type: AppNotification['type'], message: string) {
    const notif: AppNotification = {
      id: generateId('NOT'),
      timestamp: new Date().toISOString(),
      recipientId,
      recipientRole: role,
      message,
      type,
      read: false
    };
    this.state.notifications.unshift(notif);
    if (this.state.notifications.length > 500) {
      this.state.notifications.pop();
    }
    this.save();
  }

  // Table getters
  public getMasterUsers(): MasterUser[] {
    return this.state.master_users;
  }

  public getAgents(): Agent[] {
    return this.state.agents;
  }

  public getMasterWallet(): MasterWallet {
    return this.state.master_wallet;
  }

  public getWalletTransfers(): WalletTransfer[] {
    return this.state.wallet_transfers;
  }

  public getWithdrawals(): Withdrawal[] {
    return this.state.withdrawals;
  }

  public getActivityLogs(): ActivityLog[] {
    return this.state.activity_logs;
  }

  public getLoginLogs(): LoginLog[] {
    return this.state.login_logs;
  }

  public getSettings(): AppSettings {
    return this.state.settings;
  }

  public getNotifications(recipientId: string, role: string): AppNotification[] {
    return this.state.notifications.filter(n => {
      if (n.recipientRole === 'ALL') return true;
      if (role === 'MASTER_ADMIN' && n.recipientRole === 'MASTER_ADMIN') return true;
      if (role === 'AGENT' && (n.recipientId === 'all_agents' || n.recipientId === recipientId)) return true;
      return false;
    });
  }

  // Table mutators

  // --- Master Users ---
  public addMasterUser(user: MasterUser) {
    this.state.master_users.push(user);
    this.save();
  }

  public updateMasterPassword(userId: string, passwordHash: string, salt: string) {
    const user = this.state.master_users.find(u => u.id === userId);
    if (user) {
      user.passwordHash = passwordHash;
      user.salt = salt;
      this.save();
      return true;
    }
    return false;
  }

  // --- Master Wallet ---
  public addMasterFunds(amount: number, ip: string, userName: string) {
    if (amount <= 0) return false;
    this.state.master_wallet.balance += amount;
    this.state.master_wallet.updatedAt = new Date().toISOString();
    
    this.logActivity('MSTR001', userName, 'MASTER_ADMIN', 'Fund Added', `Added ₹${amount.toLocaleString()} to Master Wallet`, ip);
    this.createNotification('all_masters', 'MASTER_ADMIN', 'fund_added', `₹${amount.toLocaleString()} added successfully to Master Wallet.`);
    this.save();
    return true;
  }

  public removeMasterFunds(amount: number, ip: string, userName: string) {
    if (amount <= 0 || this.state.master_wallet.balance < amount) return false;
    this.state.master_wallet.balance -= amount;
    this.state.master_wallet.updatedAt = new Date().toISOString();
    
    this.logActivity('MSTR001', userName, 'MASTER_ADMIN', 'Fund Removed', `Removed ₹${amount.toLocaleString()} from Master Wallet`, ip);
    this.save();
    return true;
  }

  // --- Agent Management ---
  public createAgent(agentData: Omit<Agent, 'id' | 'createdAt' | 'balance' | 'status' | 'passwordHash' | 'salt'> & { passwordPlain: string }, ip: string) {
    const currentMaxId = this.state.agents.reduce((max, a) => {
      const match = a.id.match(/^AGT(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 1000);

    const nextId = `AGT${currentMaxId + 1}`;
    const salt = generateSalt();
    const passwordHash = hashPassword(agentData.passwordPlain, salt);

    const newAgent: Agent = {
      id: nextId,
      name: agentData.name,
      mobile: agentData.mobile,
      email: agentData.email,
      passwordHash,
      salt,
      status: 'Active',
      balance: 0,
      createdAt: new Date().toISOString()
    };

    this.state.agents.push(newAgent);
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Create Agent', `Created agent ${newAgent.name} (${nextId})`, ip);
    this.createNotification('all_masters', 'MASTER_ADMIN', 'agent_created', `New agent ${newAgent.name} (${nextId}) created successfully.`);
    this.save();
    return newAgent;
  }

  public updateAgent(agentId: string, updateData: Partial<Omit<Agent, 'id' | 'createdAt' | 'balance' | 'passwordHash' | 'salt'>>, ip: string) {
    const agentIndex = this.state.agents.findIndex(a => a.id === agentId);
    if (agentIndex === -1) return null;

    const agent = this.state.agents[agentIndex];
    this.state.agents[agentIndex] = { ...agent, ...updateData };
    
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Update Agent', `Updated details for Agent ${agent.name} (${agentId})`, ip);
    this.save();
    return this.state.agents[agentIndex];
  }

  public deleteAgent(agentId: string, ip: string) {
    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) return false;

    // Refund agent balance to master wallet before deletion
    if (agent.balance > 0) {
      this.state.master_wallet.balance += agent.balance;
    }

    this.state.agents = this.state.agents.filter(a => a.id !== agentId);
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Delete Agent', `Deleted agent ${agent.name} (${agentId}). Refunded balance of ₹${agent.balance} back to Master.`, ip);
    this.save();
    return true;
  }

  public resetAgentPassword(agentId: string, newPasswordPlain: string, ip: string) {
    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) return false;

    const salt = generateSalt();
    agent.salt = salt;
    agent.passwordHash = hashPassword(newPasswordPlain, salt);
    
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Reset Password', `Reset password for agent ${agent.name} (${agentId})`, ip);
    this.createNotification(agentId, 'AGENT', 'password_changed', 'Your password was reset by the Master Admin.');
    this.save();
    return true;
  }

  // --- Fund Transfer ---
  public transferFundsToAgent(agentId: string, amount: number, ip: string) {
    if (amount <= 0) return { success: false, message: 'Invalid amount' };
    if (this.state.master_wallet.balance < amount) {
      return { success: false, message: 'Insufficient Master Wallet balance' };
    }

    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) {
      return { success: false, message: 'Agent not found' };
    }
    if (agent.status !== 'Active') {
      return { success: false, message: 'Cannot transfer funds to an Inactive agent' };
    }

    // Process Transfer (Atomic Transaction)
    this.state.master_wallet.balance -= amount;
    agent.balance += amount;

    const transferId = generateId('TRF');
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];

    const transfer: WalletTransfer = {
      id: transferId,
      date: dateStr,
      time: timeStr,
      amount,
      agentId,
      agentName: agent.name,
      status: 'Success'
    };

    this.state.wallet_transfers.unshift(transfer);
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Fund Transfer', `Transferred ₹${amount.toLocaleString()} to Agent ${agent.name} (${agentId})`, ip);
    this.createNotification('all_masters', 'MASTER_ADMIN', 'fund_transfer', `₹${amount.toLocaleString()} transferred to Agent ${agent.name}.`);
    this.createNotification(agentId, 'AGENT', 'fund_transfer', `Your wallet has been credited with ₹${amount.toLocaleString()} by Master Admin.`);
    
    this.save();
    return { success: true, transfer };
  }

  // --- Fund Deduction ---
  public deductFundsFromAgent(agentId: string, amount: number, ip: string) {
    if (amount <= 0) return { success: false, message: 'Invalid amount' };

    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) {
      return { success: false, message: 'Agent not found' };
    }
    if (agent.balance < amount) {
      return { success: false, message: `Insufficient Agent balance. Current balance is ₹${agent.balance.toLocaleString()}.` };
    }

    // Process Deduction (Atomic Transaction)
    agent.balance -= amount;
    this.state.master_wallet.balance += amount;

    const transferId = generateId('TRF');
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];

    const transfer: WalletTransfer = {
      id: transferId,
      date: dateStr,
      time: timeStr,
      amount: -amount, // Negative represents deduction/cut
      agentId,
      agentName: agent.name,
      status: 'Success'
    };

    this.state.wallet_transfers.unshift(transfer);
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Fund Deduction', `Deducted ₹${amount.toLocaleString()} from Agent ${agent.name} (${agentId})`, ip);
    this.createNotification('all_masters', 'MASTER_ADMIN', 'fund_transfer', `₹${amount.toLocaleString()} deducted from Agent ${agent.name} wallet.`);
    this.createNotification(agentId, 'AGENT', 'fund_transfer', `Your wallet has been debited with ₹${amount.toLocaleString()} by Master Admin.`);
    
    this.save();
    return { success: true, transfer, message: `Successfully deducted ₹${amount.toLocaleString()} from Agent ${agent.name}'s wallet.` };
  }

  // --- Customer Withdrawal ---
  public processCustomerWithdrawal(agentId: string, withdrawalData: {
    customerName: string;
    mobile: string;
    bankName: string;
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    amount: number;
    remarks: string;
    paymentMode?: Withdrawal['paymentMode'];
  }, ip: string) {
    const { amount, customerName, accountNumber, paymentMode } = withdrawalData;

    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) {
      return { success: false, message: 'Agent not found' };
    }
    if (agent.status !== 'Active') {
      return { success: false, message: 'Your agent account is currently Inactive. Contact Administrator.' };
    }
    if (agent.balance < amount) {
      return { success: false, message: `Insufficient wallet balance. Your balance is ₹${agent.balance.toLocaleString()}.` };
    }

    // Duplicate Prevention (same customer, account number, and amount within last 2 minutes)
    const nowEpoch = Date.now();
    const lastMinutesWindow = nowEpoch - 2 * 60 * 1000;
    const isDuplicate = this.state.withdrawals.some(w => {
      const wEpoch = new Date(w.createdAt).getTime();
      return w.agentId === agentId &&
             w.accountNumber === accountNumber &&
             w.amount === amount &&
             wEpoch > lastMinutesWindow;
    });

    if (isDuplicate) {
      return { success: false, message: 'Duplicate transaction detected. Please wait 2 minutes before repeating this transaction.' };
    }

    // Deduct from Agent Wallet
    agent.balance -= amount;

    const transactionId = generateId('TXN');
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];

    // Generate unique 12-digit numeric UTR code
    const utrDigits = Math.floor(100000000000 + Math.random() * 900000000000).toString();
    const generatedUtr = `KUBR${utrDigits}`;

    const withdrawal: Withdrawal = {
      id: transactionId,
      date: dateStr,
      time: timeStr,
      agentId,
      agentName: agent.name,
      customerName,
      mobile: withdrawalData.mobile,
      bankName: withdrawalData.bankName,
      accountHolderName: withdrawalData.accountHolderName,
      accountNumber,
      ifscCode: withdrawalData.ifscCode,
      amount,
      remarks: withdrawalData.remarks || 'Customer Cashout',
      status: 'Success', // Defaults to Success
      createdAt: now.toISOString(),
      paymentMode: paymentMode || 'IMPS',
      utr: generatedUtr
    };

    this.state.withdrawals.unshift(withdrawal);
    this.logActivity(agentId, agent.name, 'AGENT', 'Customer Withdrawal Submitted', `Submitted withdrawal of ₹${amount.toLocaleString()} for ${customerName}. Transaction ID: ${transactionId}`, ip);
    this.createNotification('all_masters', 'MASTER_ADMIN', 'info', `New withdrawal request of ₹${amount.toLocaleString()} submitted by agent ${agent.name}.`);
    
    this.save();
    return { success: true, withdrawal };
  }

  // --- Withdrawal Status Management ---
  public updateWithdrawalStatus(transactionId: string, newStatus: Withdrawal['status'], ip: string, extra?: { failureReason?: string; utr?: string }) {
    const withdrawal = this.state.withdrawals.find(w => w.id === transactionId);
    if (!withdrawal) return { success: false, message: 'Transaction not found' };

    const oldStatus = withdrawal.status;

    // Handle wallet adjustments if transaction fails
    if (oldStatus !== 'Failed' && newStatus === 'Failed') {
      // Revert the amount back to the Agent's wallet
      const agent = this.state.agents.find(a => a.id === withdrawal.agentId);
      if (agent) {
        agent.balance += withdrawal.amount;
        this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Withdrawal Refund', `Refunded ₹${withdrawal.amount.toLocaleString()} to Agent ${agent.name} (${agent.id}) due to failed withdrawal ${transactionId}`, ip);
        this.createNotification(agent.id, 'AGENT', 'withdrawal_failed', `Withdrawal of ₹${withdrawal.amount.toLocaleString()} failed. Amount credited back to your wallet.`);
      }
    } else if (oldStatus === 'Failed' && newStatus !== 'Failed') {
      // Re-deduct from agent's wallet if transitioning from Failed to Pending/Processing/Success
      const agent = this.state.agents.find(a => a.id === withdrawal.agentId);
      if (agent) {
        if (agent.balance < withdrawal.amount) {
          return { success: false, message: `Cannot change status. Agent has insufficient wallet balance (₹${agent.balance.toLocaleString()}) to re-deduct funds.` };
        }
        agent.balance -= withdrawal.amount;
        this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Withdrawal Re-deduction', `Re-deducted ₹${withdrawal.amount.toLocaleString()} from Agent ${agent.name} (${agent.id}) due to status change on ${transactionId}`, ip);
      }
    }

    withdrawal.status = newStatus;
    if (extra?.failureReason !== undefined) {
      withdrawal.failureReason = extra.failureReason;
    }
    if (extra?.utr !== undefined) {
      withdrawal.utr = extra.utr;
    }

    // Ensure we have a UTR if it transitioned to Success and does not already have one
    if (newStatus === 'Success' && !withdrawal.utr) {
      const utrDigits = Math.floor(100000000000 + Math.random() * 900000000000).toString();
      withdrawal.utr = `KUBR${utrDigits}`;
    }
    
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Update Withdrawal Status', `Updated withdrawal ${transactionId} status from ${oldStatus} to ${newStatus}`, ip);
    
    if (newStatus === 'Success') {
      this.createNotification(withdrawal.agentId, 'AGENT', 'withdrawal_success', `Withdrawal of ₹${withdrawal.amount.toLocaleString()} for ${withdrawal.customerName} has been APPROVED/SUCCESSFUL.`);
    }

    this.save();
    return { success: true, withdrawal };
  }

  // --- Admin Settings ---
  public updateSettings(settingsData: Partial<AppSettings>, ip: string) {
    this.state.settings = { ...this.state.settings, ...settingsData };
    this.logActivity('MSTR001', 'admin', 'MASTER_ADMIN', 'Update Settings', `Updated app settings. Website name set to: ${this.state.settings.websiteName}`, ip);
    this.save();
    return this.state.settings;
  }

  // --- Mark Notifications Read ---
  public markNotificationsRead(recipientId: string, role: string) {
    this.state.notifications.forEach(n => {
      if (n.recipientRole === 'ALL') {
        n.read = true;
      } else if (role === 'MASTER_ADMIN' && n.recipientRole === 'MASTER_ADMIN') {
        n.read = true;
      } else if (role === 'AGENT' && (n.recipientId === 'all_agents' || n.recipientId === recipientId)) {
        n.read = true;
      }
    });
    this.save();
  }

  // --- Beneficiary Management ---
  public getBeneficiaries(agentId: string) {
    if (!this.state.beneficiaries) {
      this.state.beneficiaries = [];
    }
    return this.state.beneficiaries.filter(b => b.agentId === agentId);
  }

  public addBeneficiary(agentId: string, beneficiaryData: { mobile: string; accountHolderName: string; accountNumber: string; ifscCode: string }, ip: string) {
    if (!this.state.beneficiaries) {
      this.state.beneficiaries = [];
    }

    // Duplicate check: Prevent duplicate beneficiaries with the same Account Number and IFSC Code
    const exists = this.state.beneficiaries.some(b => 
      b.accountNumber.trim() === beneficiaryData.accountNumber.trim() && 
      b.ifscCode.trim().toUpperCase() === beneficiaryData.ifscCode.trim().toUpperCase()
    );
    if (exists) {
      return { success: false, message: 'Beneficiary with this Account Number and IFSC Code already exists.' };
    }

    const beneficiary: Beneficiary = {
      id: generateId('BEN'),
      agentId,
      mobile: beneficiaryData.mobile,
      accountHolderName: beneficiaryData.accountHolderName,
      accountNumber: beneficiaryData.accountNumber,
      ifscCode: beneficiaryData.ifscCode.toUpperCase(),
      dateAdded: new Date().toISOString().split('T')[0],
      status: 'Verified'
    };

    this.state.beneficiaries.push(beneficiary);
    this.logActivity(agentId, 'agent', 'AGENT', 'Add Beneficiary', `Added beneficiary ${beneficiary.accountHolderName} (${beneficiary.accountNumber})`, ip);
    this.save();
    return { success: true, beneficiary };
  }

  public updateBeneficiary(id: string, agentId: string, beneficiaryData: { mobile: string; accountHolderName: string; accountNumber: string; ifscCode: string }, ip: string) {
    if (!this.state.beneficiaries) {
      this.state.beneficiaries = [];
    }

    const beneficiary = this.state.beneficiaries.find(b => b.id === id && b.agentId === agentId);
    if (!beneficiary) {
      return { success: false, message: 'Beneficiary not found' };
    }

    // Duplicate check for other beneficiaries
    const duplicate = this.state.beneficiaries.some(b => 
      b.id !== id && 
      b.accountNumber.trim() === beneficiaryData.accountNumber.trim() && 
      b.ifscCode.trim().toUpperCase() === beneficiaryData.ifscCode.trim().toUpperCase()
    );
    if (duplicate) {
      return { success: false, message: 'Another beneficiary with this Account Number and IFSC Code already exists.' };
    }

    beneficiary.mobile = beneficiaryData.mobile;
    beneficiary.accountHolderName = beneficiaryData.accountHolderName;
    beneficiary.accountNumber = beneficiaryData.accountNumber;
    beneficiary.ifscCode = beneficiaryData.ifscCode.toUpperCase();

    this.logActivity(agentId, 'agent', 'AGENT', 'Update Beneficiary', `Updated beneficiary ${beneficiary.accountHolderName} (${beneficiary.accountNumber})`, ip);
    this.save();
    return { success: true, beneficiary };
  }

  public deleteBeneficiary(id: string, agentId: string, ip: string) {
    if (!this.state.beneficiaries) {
      this.state.beneficiaries = [];
      return { success: false, message: 'Beneficiary not found' };
    }

    const index = this.state.beneficiaries.findIndex(b => b.id === id && b.agentId === agentId);
    if (index === -1) {
      return { success: false, message: 'Beneficiary not found' };
    }

    const [beneficiary] = this.state.beneficiaries.splice(index, 1);
    this.logActivity(agentId, 'agent', 'AGENT', 'Delete Beneficiary', `Deleted beneficiary ${beneficiary.accountHolderName} (${beneficiary.accountNumber})`, ip);
    this.save();
    return { success: true, message: 'Beneficiary Deleted Successfully' };
  }
}

export const db = new Database();
export default db;
