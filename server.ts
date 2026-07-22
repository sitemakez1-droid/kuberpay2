/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db, verifyToken, createToken, hashPassword, generateSalt } from './src/server/db';
import { AppSettings, UserRole } from './src/types';

// Extend Request interface to include user session
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    name?: string;
    email: string;
    role: UserRole;
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Global parsing middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Add basic security headers
  app.use((req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Client IP retriever helper
  const getClientIp = (req: Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      const ips = (forwarded as string).split(',');
      return ips[0].trim();
    }
    return req.socket.remoteAddress || '127.0.0.1';
  };

  // JWT Auth Authentication Middleware
  const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ success: false, message: 'Access denied. Token missing.' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(403).json({ success: false, message: 'Invalid or expired session. Please login again.' });
    }

    req.user = decoded;
    next();
  };

  // Role Checker Middleware
  const requireRole = (role: UserRole) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user || req.user.role !== role) {
        return res.status(403).json({ success: false, message: 'Forbidden. Unauthorized access.' });
      }
      next();
    };
  };

  // ==========================================
  // 1. PUBLIC AUTHENTICATION ENDPOINTS
  // ==========================================

  // Login Endpoint (Handles both MASTER_ADMIN and AGENT)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { username, password } = req.body;
    const ip = getClientIp(req);

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please enter both Username/Agent ID and Password.' });
    }

    // Try finding in Master Users first
    const masterUser = db.getMasterUsers().find(u => u.username.toLowerCase() === username.toLowerCase());
    if (masterUser) {
      const hash = hashPassword(password, masterUser.salt);
      if (hash === masterUser.passwordHash) {
        // Successful Master Login
        const payload = {
          id: masterUser.id,
          username: masterUser.username,
          email: masterUser.email,
          role: 'MASTER_ADMIN' as UserRole
        };
        const token = createToken(payload);
        
        db.logLogin(masterUser.id, masterUser.username, 'MASTER_ADMIN', ip, 'Success', 'Successfully logged into Master Admin Panel.');
        db.logActivity(masterUser.id, masterUser.username, 'MASTER_ADMIN', 'Login', 'Logged into Master Admin Panel', ip);
        
        return res.json({
          success: true,
          token,
          user: {
            id: masterUser.id,
            username: masterUser.username,
            name: 'Master Admin',
            email: masterUser.email,
            role: 'MASTER_ADMIN'
          }
        });
      } else {
        db.logLogin('MSTR-UNKNOWN', username, 'MASTER_ADMIN', ip, 'Failed', 'Incorrect password for Master Admin login.');
        return res.status(401).json({ success: false, message: 'Incorrect password.' });
      }
    }

    // Try finding in Agents table next
    const agent = db.getAgents().find(a => a.id.toLowerCase() === username.toLowerCase() || a.email.toLowerCase() === username.toLowerCase());
    if (agent) {
      if (agent.status !== 'Active') {
        db.logLogin(agent.id, agent.name, 'AGENT', ip, 'Failed', 'Attempted login to inactive Agent account.');
        return res.status(403).json({ success: false, message: 'Your agent account is currently Inactive. Please contact the administrator.' });
      }

      const hash = hashPassword(password, agent.salt);
      if (hash === agent.passwordHash) {
        // Successful Agent Login
        const payload = {
          id: agent.id,
          username: agent.id,
          name: agent.name,
          email: agent.email,
          role: 'AGENT' as UserRole
        };
        const token = createToken(payload);

        db.logLogin(agent.id, agent.name, 'AGENT', ip, 'Success', 'Successfully logged into Agent Panel.');
        db.logActivity(agent.id, agent.name, 'AGENT', 'Login', 'Logged into Agent Panel', ip);

        return res.json({
          success: true,
          token,
          user: {
            id: agent.id,
            username: agent.id,
            name: agent.name,
            email: agent.email,
            role: 'AGENT',
            balance: agent.balance
          }
        });
      } else {
        db.logLogin(agent.id, agent.name, 'AGENT', ip, 'Failed', 'Incorrect password for Agent login.');
        return res.status(401).json({ success: false, message: 'Incorrect password.' });
      }
    }

    // No user found at all
    db.logLogin('UNKNOWN', username, 'AGENT', ip, 'Failed', `Login attempt for non-existent user identifier: ${username}`);
    return res.status(401).json({ success: false, message: 'User ID or Agent ID not found.' });
  });

  // Get Current Session (Me)
  app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ success: false });

    // Refresh dynamic state like wallet balance for agent
    if (req.user.role === 'AGENT') {
      const agent = db.getAgents().find(a => a.id === req.user?.id);
      if (!agent) return res.status(401).json({ success: false, message: 'Agent not found' });
      return res.json({
        success: true,
        user: {
          id: agent.id,
          username: agent.id,
          name: agent.name,
          email: agent.email,
          role: 'AGENT',
          balance: agent.balance,
          status: agent.status
        }
      });
    }

    return res.json({
      success: true,
      user: req.user
    });
  });

  // Change Password Endpoint
  app.post('/api/auth/change-password', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    const { oldPassword, newPassword } = req.body;
    const ip = getClientIp(req);
    const userSession = req.user!;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide both your old and new password.' });
    }

    if (userSession.role === 'MASTER_ADMIN') {
      const admin = db.getMasterUsers().find(u => u.id === userSession.id);
      if (!admin) return res.status(404).json({ success: false, message: 'User not found' });

      const hash = hashPassword(oldPassword, admin.salt);
      if (hash !== admin.passwordHash) {
        return res.status(400).json({ success: false, message: 'Incorrect old password.' });
      }

      const salt = generateSalt();
      const newHash = hashPassword(newPassword, salt);
      db.updateMasterPassword(admin.id, newHash, salt);
      db.logActivity(admin.id, admin.username, 'MASTER_ADMIN', 'Password Change', 'Successfully changed master password.', ip);
      db.createNotification('all_masters', 'MASTER_ADMIN', 'password_changed', 'Master Admin password has been updated.');

      return res.json({ success: true, message: 'Password changed successfully.' });
    } else {
      // Agent
      const agent = db.getAgents().find(a => a.id === userSession.id);
      if (!agent) return res.status(404).json({ success: false, message: 'Agent not found' });

      const hash = hashPassword(oldPassword, agent.salt);
      if (hash !== agent.passwordHash) {
        return res.status(400).json({ success: false, message: 'Incorrect old password.' });
      }

      const salt = generateSalt();
      const newHash = hashPassword(newPassword, salt);
      agent.salt = salt;
      agent.passwordHash = newHash;
      db.logActivity(agent.id, agent.name, 'AGENT', 'Password Change', 'Successfully changed password.', ip);
      db.createNotification(agent.id, 'AGENT', 'password_changed', 'Your password has been changed successfully.');
      
      // Persist changes
      db.updateAgent(agent.id, {}, ip); // Saves db

      return res.json({ success: true, message: 'Password changed successfully.' });
    }
  });

  // Forgot password mockup for UX demo (Simply resets the password to 'kuber123' or 'agent123' with notifications for demo flow)
  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { username } = req.body;
    const ip = getClientIp(req);

    if (!username) {
      return res.status(400).json({ success: false, message: 'Please provide your User ID or Agent ID.' });
    }

    const agent = db.getAgents().find(a => a.id.toLowerCase() === username.toLowerCase() || a.email.toLowerCase() === username.toLowerCase());
    if (agent) {
      // Reset password to agent123 for simplicity in forgot-password mock flow
      const resetSuccess = db.resetAgentPassword(agent.id, 'agent123', ip);
      if (resetSuccess) {
        return res.json({
          success: true,
          message: `Password has been reset for demo purposes to 'agent123'. An activity log has been recorded.`
        });
      }
    }

    const master = db.getMasterUsers().find(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === username.toLowerCase());
    if (master) {
      const salt = generateSalt();
      const newHash = hashPassword('admin123', salt);
      db.updateMasterPassword(master.id, newHash, salt);
      db.logActivity(master.id, master.username, 'MASTER_ADMIN', 'Forgot Password Reset', 'Reset master password to admin123 via forgot-password route.', ip);
      return res.json({
        success: true,
        message: `Master Admin password has been reset to 'admin123' for recovery purposes.`
      });
    }

    return res.status(404).json({ success: false, message: 'No registered user or agent found with that ID or Email.' });
  });

  // ==========================================
  // 2. MASTER ADMIN PROTECTED ENDPOINTS
  // ==========================================

  // Master Dashboard Stats
  app.get('/api/master/dashboard', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const agents = db.getAgents();
    const withdrawals = db.getWithdrawals();
    const transfers = db.getWalletTransfers();
    const wallet = db.getMasterWallet();

    const totalAgents = agents.length;
    const totalFundAdded = transfers.reduce((acc, t) => acc + t.amount, 0) + wallet.balance; // initial estimate
    const totalFundTransferred = transfers.reduce((acc, t) => acc + t.amount, 0);
    const totalWithdrawals = withdrawals.reduce((acc, w) => acc + w.amount, 0);

    const pendingWithdrawals = withdrawals.filter(w => w.status === 'Pending').reduce((acc, w) => acc + w.amount, 0);
    const pendingCount = withdrawals.filter(w => w.status === 'Pending').length;

    const successfulWithdrawals = withdrawals.filter(w => w.status === 'Success').reduce((acc, w) => acc + w.amount, 0);
    const successCount = withdrawals.filter(w => w.status === 'Success').length;

    const failedWithdrawals = withdrawals.filter(w => w.status === 'Failed').reduce((acc, w) => acc + w.amount, 0);
    const failedCount = withdrawals.filter(w => w.status === 'Failed').length;

    const processingWithdrawals = withdrawals.filter(w => w.status === 'Processing').reduce((acc, w) => acc + w.amount, 0);
    const processingCount = withdrawals.filter(w => w.status === 'Processing').length;

    res.json({
      success: true,
      stats: {
        masterWalletBalance: wallet.balance,
        totalAgents,
        totalFundAdded,
        totalFundTransferred,
        totalWithdrawals,
        pendingWithdrawals,
        pendingCount,
        successfulWithdrawals,
        successCount,
        failedWithdrawals,
        failedCount,
        processingWithdrawals,
        processingCount
      }
    });
  });

  // Master Wallet management
  app.post('/api/master/wallet/add', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { amount } = req.body;
    const ip = getClientIp(req);
    const user = req.user!;

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid amount greater than 0.' });
    }

    const success = db.addMasterFunds(Number(amount), ip, user.username);
    if (success) {
      return res.json({ success: true, balance: db.getMasterWallet().balance, message: `Successfully added ₹${Number(amount).toLocaleString()} to Master Wallet.` });
    }
    return res.status(500).json({ success: false, message: 'Failed to add funds.' });
  });

  app.post('/api/master/wallet/remove', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { amount } = req.body;
    const ip = getClientIp(req);
    const user = req.user!;

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid amount greater than 0.' });
    }

    const success = db.removeMasterFunds(Number(amount), ip, user.username);
    if (success) {
      return res.json({ success: true, balance: db.getMasterWallet().balance, message: `Successfully removed ₹${Number(amount).toLocaleString()} from Master Wallet.` });
    }
    return res.status(400).json({ success: false, message: 'Insufficient Master Wallet balance.' });
  });

  // Agent CRUD Operations
  app.get('/api/master/agents', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const agents = db.getAgents().map(a => {
      const { passwordHash, salt, ...agentPublic } = a;
      return agentPublic;
    });
    res.json({ success: true, agents });
  });

  app.post('/api/master/agents', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { name, mobile, email, password } = req.body;
    const ip = getClientIp(req);

    if (!name || !mobile || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields (Name, Mobile, Email, Password) are required.' });
    }

    // Verify unique email/mobile
    const exists = db.getAgents().some(a => a.email.toLowerCase() === email.toLowerCase() || a.mobile === mobile);
    if (exists) {
      return res.status(400).json({ success: false, message: 'An agent with this Email or Mobile Number already exists.' });
    }

    const newAgent = db.createAgent({ name, mobile, email, passwordPlain: password }, ip);
    res.status(201).json({ success: true, agent: newAgent, message: `Agent ${newAgent.name} created successfully with ID ${newAgent.id}.` });
  });

  app.put('/api/master/agents/:id', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { name, mobile, email, status } = req.body;
    const ip = getClientIp(req);

    if (status && status !== 'Active' && status !== 'Inactive') {
      return res.status(400).json({ success: false, message: 'Status must be Active or Inactive.' });
    }

    const updated = db.updateAgent(id, { name, mobile, email, status }, ip);
    if (updated) {
      return res.json({ success: true, agent: updated, message: `Agent ${id} details updated successfully.` });
    }
    return res.status(404).json({ success: false, message: 'Agent not found.' });
  });

  app.delete('/api/master/agents/:id', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const ip = getClientIp(req);

    const success = db.deleteAgent(id, ip);
    if (success) {
      return res.json({ success: true, message: `Agent ${id} deleted successfully. Outstanding wallet balance refunded to Master.` });
    }
    return res.status(404).json({ success: false, message: 'Agent not found.' });
  });

  app.post('/api/master/agents/:id/reset-password', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { password } = req.body;
    const ip = getClientIp(req);

    if (!password) {
      return res.status(400).json({ success: false, message: 'Please provide a new password.' });
    }

    const success = db.resetAgentPassword(id, password, ip);
    if (success) {
      return res.json({ success: true, message: `Password for agent ${id} reset successfully.` });
    }
    return res.status(404).json({ success: false, message: 'Agent not found.' });
  });

  // Fund Transfer (Master → Agent Wallet)
  app.post('/api/master/transfers', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { agentId, amount } = req.body;
    const ip = getClientIp(req);

    if (!agentId || !amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Please select an agent and enter a valid amount greater than 0.' });
    }

    const result = db.transferFundsToAgent(agentId, Number(amount), ip);
    if (result.success) {
      return res.json({ success: true, transfer: result.transfer, message: result.message });
    }
    return res.status(400).json({ success: false, message: result.message });
  });

  // Fund Deduction (Agent Wallet → Master)
  app.post('/api/master/deductions', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { agentId, amount } = req.body;
    const ip = getClientIp(req);

    if (!agentId || !amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Please select an agent and enter a valid amount greater than 0.' });
    }

    const result = db.deductFundsFromAgent(agentId, Number(amount), ip);
    if (result.success) {
      return res.json({ success: true, transfer: result.transfer, message: result.message });
    }
    return res.status(400).json({ success: false, message: result.message });
  });

  app.get('/api/master/transfers', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, transfers: db.getWalletTransfers() });
  });

  // Master Withdrawal Approval/Status Updates
  app.get('/api/master/withdrawals', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, withdrawals: db.getWithdrawals() });
  });

  app.put('/api/master/withdrawals/:id/status', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { status, failureReason, utr } = req.body; // Pending, Processing, Success, Failed
    const ip = getClientIp(req);

    if (!status || !['Pending', 'Processing', 'Success', 'Failed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value. Options: Pending, Processing, Success, Failed.' });
    }

    const result = db.updateWithdrawalStatus(id, status, ip, { failureReason, utr });
    if (result.success) {
      return res.json({ success: true, withdrawal: result.withdrawal, message: `Withdrawal transaction status set to ${status}.` });
    }
    return res.status(400).json({ success: false, message: result.message });
  });

  // ==========================================
  // 3. AGENT DASHBOARD & CASH-OUT ENDPOINTS
  // ==========================================

  // Agent Wallet Info & Stats
  app.get('/api/agent/dashboard', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const agent = db.getAgents().find(a => a.id === agentId);
    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });

    const withdrawals = db.getWithdrawals().filter(w => w.agentId === agentId);
    
    // Calculate Today's Payouts
    const todayStr = new Date().toISOString().split('T')[0];
    const todayWithdrawal = withdrawals
      .filter(w => w.date === todayStr && w.status !== 'Failed')
      .reduce((sum, w) => sum + w.amount, 0);

    const totalWithdrawal = withdrawals
      .filter(w => w.status !== 'Failed')
      .reduce((sum, w) => sum + w.amount, 0);

    const successfulTransactions = withdrawals.filter(w => w.status === 'Success').length;
    const failedTransactions = withdrawals.filter(w => w.status === 'Failed').length;

    res.json({
      success: true,
      stats: {
        walletBalance: agent.balance,
        todayWithdrawal,
        totalWithdrawal,
        successfulTransactions,
        failedTransactions,
        status: agent.status
      }
    });
  });

  // Post Customer Withdrawal
  app.post('/api/agent/withdrawal', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const { customerName, mobile, bankName, accountHolderName, accountNumber, confirmAccountNumber, ifscCode, amount, remarks, paymentMode } = req.body;
    const ip = getClientIp(req);

    // Validation
    if (!customerName || !mobile || !bankName || !accountHolderName || !accountNumber || !confirmAccountNumber || !ifscCode || !amount) {
      return res.status(400).json({ success: false, message: 'All withdrawal fields (except remarks) are required.' });
    }

    if (accountNumber !== confirmAccountNumber) {
      return res.status(400).json({ success: false, message: 'Account Number and Confirm Account Number do not match.' });
    }

    if (isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid withdrawal amount greater than 0.' });
    }

    // Enforce Beneficiary Save Verification Requirement
    const beneficiaries = db.getBeneficiaries(agentId);
    const savedBen = beneficiaries.find(b => 
      b.accountNumber.trim() === accountNumber.trim() && 
      b.ifscCode.trim().toUpperCase() === ifscCode.trim().toUpperCase()
    );
    if (!savedBen) {
      return res.status(400).json({ 
        success: false, 
        message: 'No payment is allowed until the beneficiary is saved successfully. Please add and save the beneficiary first.' 
      });
    }

    const result = db.processCustomerWithdrawal(agentId, {
      customerName,
      mobile,
      bankName,
      accountHolderName,
      accountNumber,
      ifscCode,
      amount: Number(amount),
      remarks: remarks || '',
      paymentMode
    }, ip);

    if (result.success) {
      return res.status(201).json({
        success: true,
        withdrawal: result.withdrawal,
        message: 'Withdrawal request has been received and processed successfully. Funds deducted from wallet.'
      });
    }

    return res.status(400).json({ success: false, message: result.message });
  });

  // --- Beneficiary API Routes ---
  // Get all beneficiaries for the logged-in agent
  app.get('/api/agent/beneficiaries', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const beneficiaries = db.getBeneficiaries(agentId);
    return res.json({ success: true, beneficiaries });
  });

  // Add new beneficiary
  app.post('/api/agent/beneficiaries', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const { mobile, accountHolderName, accountNumber, confirmAccountNumber, ifscCode } = req.body;
    const ip = getClientIp(req);

    if (!mobile || !accountHolderName || !accountNumber || !confirmAccountNumber || !ifscCode) {
      return res.status(400).json({ success: false, message: 'All fields are mandatory.' });
    }

    if (mobile.length !== 10 || isNaN(Number(mobile))) {
      return res.status(400).json({ success: false, message: 'Mobile Number must be exactly 10 digits.' });
    }

    if (accountNumber !== confirmAccountNumber) {
      return res.status(400).json({ success: false, message: 'Account Number and Confirm Account Number must match.' });
    }

    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
    if (!ifscRegex.test(ifscCode)) {
      return res.status(400).json({ success: false, message: 'IFSC Code must be in a valid format (e.g. SBIN0001234).' });
    }

    const result = db.addBeneficiary(agentId, {
      mobile,
      accountHolderName,
      accountNumber,
      ifscCode
    }, ip);

    if (result.success) {
      return res.status(201).json({ 
        success: true, 
        beneficiary: result.beneficiary, 
        message: 'Beneficiary Added Successfully' 
      });
    }

    return res.status(400).json({ success: false, message: result.message });
  });

  // Update an existing beneficiary
  app.put('/api/agent/beneficiaries/:id', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const { id } = req.params;
    const { mobile, accountHolderName, accountNumber, confirmAccountNumber, ifscCode } = req.body;
    const ip = getClientIp(req);

    if (!mobile || !accountHolderName || !accountNumber || !confirmAccountNumber || !ifscCode) {
      return res.status(400).json({ success: false, message: 'All fields are mandatory.' });
    }

    if (mobile.length !== 10 || isNaN(Number(mobile))) {
      return res.status(400).json({ success: false, message: 'Mobile Number must be exactly 10 digits.' });
    }

    if (accountNumber !== confirmAccountNumber) {
      return res.status(400).json({ success: false, message: 'Account Number and Confirm Account Number must match.' });
    }

    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
    if (!ifscRegex.test(ifscCode)) {
      return res.status(400).json({ success: false, message: 'IFSC Code must be in a valid format (e.g. SBIN0001234).' });
    }

    const result = db.updateBeneficiary(id, agentId, {
      mobile,
      accountHolderName,
      accountNumber,
      ifscCode
    }, ip);

    if (result.success) {
      return res.json({ 
        success: true, 
        beneficiary: result.beneficiary, 
        message: 'Beneficiary Updated Successfully' 
      });
    }

    return res.status(400).json({ success: false, message: result.message });
  });

  // Delete an existing beneficiary
  app.delete('/api/agent/beneficiaries/:id', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    const { id } = req.params;
    const ip = getClientIp(req);

    const result = db.deleteBeneficiary(id, agentId, ip);
    if (result.success) {
      return res.json({ success: true, message: result.message });
    }

    return res.status(400).json({ success: false, message: result.message });
  });

  // Agent's Transaction History with Search & Filter
  app.get('/api/agent/transactions', authenticateToken, requireRole('AGENT'), (req: AuthenticatedRequest, res: Response) => {
    const agentId = req.user!.id;
    let transactions = db.getWithdrawals().filter(w => w.agentId === agentId);

    // Filters
    const { filter, search } = req.query;

    const todayStr = new Date().toISOString().split('T')[0];

    if (filter === 'today') {
      transactions = transactions.filter(t => t.date === todayStr);
    } else if (filter === 'week') {
      const oneWeekAgo = Date.now() - 7 * 24 * 3600 * 1000;
      transactions = transactions.filter(t => new Date(t.createdAt).getTime() > oneWeekAgo);
    } else if (filter === 'month') {
      const oneMonthAgo = Date.now() - 30 * 24 * 3600 * 1000;
      transactions = transactions.filter(t => new Date(t.createdAt).getTime() > oneMonthAgo);
    }

    if (search) {
      const searchStr = (search as string).toLowerCase();
      transactions = transactions.filter(t => 
        t.id.toLowerCase().includes(searchStr) ||
        t.customerName.toLowerCase().includes(searchStr) ||
        t.mobile.includes(searchStr) ||
        t.bankName.toLowerCase().includes(searchStr)
      );
    }

    res.json({ success: true, transactions });
  });

  // ==========================================
  // 4. GENERAL ENDPOINTS (LOGS, SETTINGS, NOTIFS)
  // ==========================================

  // App settings get/put
  app.get('/api/settings', (req: Request, res: Response) => {
    res.json({ success: true, settings: db.getSettings() });
  });

  app.put('/api/settings', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const ip = getClientIp(req);
    const settings = db.updateSettings(req.body, ip);
    res.json({ success: true, settings, message: 'Settings updated successfully.' });
  });

  // Get notifications
  app.get('/api/notifications', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const notifs = db.getNotifications(user.id, user.role);
    res.json({ success: true, notifications: notifs });
  });

  app.post('/api/notifications/read', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    db.markNotificationsRead(user.id, user.role);
    res.json({ success: true, message: 'Notifications marked as read.' });
  });

  // System Logs
  app.get('/api/logs/activity', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, logs: db.getActivityLogs() });
  });

  app.get('/api/logs/login', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, logs: db.getLoginLogs() });
  });

  // ==========================================
  // 5. REPORTS ENGINE (MASTER EXPORTS CSV)
  // ==========================================
  app.get('/api/reports/download', authenticateToken, requireRole('MASTER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const { type, agentId } = req.query; // daily, weekly, monthly, agent, wallet
    const withdrawals = db.getWithdrawals();
    const transfers = db.getWalletTransfers();
    const agents = db.getAgents();

    let data: any[] = [];
    let headers: string[] = [];
    let filename = 'report.csv';

    const nowEpoch = Date.now();

    if (type === 'daily') {
      const todayStr = new Date().toISOString().split('T')[0];
      data = withdrawals.filter(w => w.date === todayStr);
      headers = ['Date', 'Time', 'Transaction ID', 'Agent ID', 'Agent Name', 'Customer Name', 'Bank Name', 'Account Number', 'Amount', 'Status'];
      filename = `daily-withdrawal-report-${todayStr}.csv`;
    } else if (type === 'weekly') {
      const sevenDaysAgo = nowEpoch - 7 * 24 * 3600 * 1000;
      data = withdrawals.filter(w => new Date(w.createdAt).getTime() >= sevenDaysAgo);
      headers = ['Date', 'Time', 'Transaction ID', 'Agent ID', 'Agent Name', 'Customer Name', 'Bank Name', 'Account Number', 'Amount', 'Status'];
      filename = 'weekly-withdrawal-report.csv';
    } else if (type === 'monthly') {
      const thirtyDaysAgo = nowEpoch - 30 * 24 * 3600 * 1000;
      data = withdrawals.filter(w => new Date(w.createdAt).getTime() >= thirtyDaysAgo);
      headers = ['Date', 'Time', 'Transaction ID', 'Agent ID', 'Agent Name', 'Customer Name', 'Bank Name', 'Account Number', 'Amount', 'Status'];
      filename = 'monthly-withdrawal-report.csv';
    } else if (type === 'agent') {
      if (!agentId) {
        return res.status(400).json({ success: false, message: 'Please specify an Agent ID for the Agent Wise Report.' });
      }
      data = withdrawals.filter(w => w.agentId === agentId);
      headers = ['Date', 'Time', 'Transaction ID', 'Customer Name', 'Bank Name', 'Account Number', 'Amount', 'Status', 'Remarks'];
      filename = `agent-wise-report-${agentId}.csv`;
    } else if (type === 'wallet') {
      // Wallet flow report combining transfers and master adjustments
      data = transfers;
      headers = ['Date', 'Time', 'Transfer ID', 'Agent ID', 'Agent Name', 'Amount Transferred', 'Status'];
      filename = 'wallet-transfers-report.csv';
    } else {
      return res.status(400).json({ success: false, message: 'Invalid report type requested.' });
    }

    // Generate CSV string
    let csvContent = headers.join(',') + '\n';
    
    data.forEach(item => {
      let row: string[] = [];
      if (type === 'wallet') {
        row = [
          item.date,
          item.time,
          item.id,
          item.agentId,
          item.agentName,
          item.amount.toString(),
          item.status
        ];
      } else if (type === 'agent') {
        row = [
          item.date,
          item.time,
          item.id,
          `"${item.customerName.replace(/"/g, '""')}"`,
          `"${item.bankName.replace(/"/g, '""')}"`,
          `'${item.accountNumber}`, // Single quote prefix to keep formatting in Excel
          item.amount.toString(),
          item.status,
          `"${(item.remarks || '').replace(/"/g, '""')}"`
        ];
      } else {
        // standard withdrawals
        row = [
          item.date,
          item.time,
          item.id,
          item.agentId,
          `"${item.agentName.replace(/"/g, '""')}"`,
          `"${item.customerName.replace(/"/g, '""')}"`,
          `"${item.bankName.replace(/"/g, '""')}"`,
          `'${item.accountNumber}`,
          item.amount.toString(),
          item.status
        ];
      }
      csvContent += row.join(',') + '\n';
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    return res.status(200).send(csvContent);
  });

  // ==========================================
  // 6. FRONTEND SERVING / VITE INTEGRATION
  // ==========================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KUBER PAY server running on http://localhost:${PORT}`);
  });
}

startServer();
