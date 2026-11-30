/**
 * AdminClientProjectsPage.jsx — Client Projects & Commercial Accounts Hub
 * Tracks Client Contracts, Budgets, Received Revenue, Pending Dues, Delivery Status,
 * Ad Spend (Google/Meta), and SnapTech Net Account Balance.
 */
import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Users,
  FolderKanban,
  Plus,
  Search,
  DollarSign,
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  Code2,
  ArrowRight,
  Filter,
  Megaphone,
  Building2,
  Phone,
  Mail,
  Calendar,
  Layers,
  X,
  Check,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { api } from '@/utils/api'
import { useToast } from '@/components/ui/ToastProvider'
import { ConfirmModal } from '@/components/ui'

// Helper: parse currency numbers
const parseMoney = (val) => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (!val) return 0
  const cleaned = String(val).replace(/[^0-9.]/g, '')
  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : num
}

const PROJECT_TYPES = [
  'Website Development',
  'E-Commerce Website',
  'Web Application',
  'Mobile Application',
  'Client Portal',
  'Admin Panel / CRM',
  'SEO & Digital Marketing',
  'Maintenance & Support',
  'Custom Project',
]

const PAYMENT_STATUS_OPTS = [
  { value: 'PENDING', label: 'Payment Pending', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'ADVANCE_PAID', label: 'Advance Paid', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'PARTIAL', label: 'Partial Payment', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'FULLY_PAID', label: 'Fully Paid', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
]

export default function AdminClientProjectsPage() {
  const qc = useQueryClient()
  const { addToast } = useToast()

  // State
  const [search, setSearch] = useState('')
  const [deliveryFilter, setDeliveryFilter] = useState('ALL') // ALL | IN_DEV | DELIVERED
  const [paymentFilter, setPaymentFilter] = useState('ALL')
  const [showProjectModal, setShowProjectModal] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [showAdSpendModal, setShowAdSpendModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState({ isOpen: false, id: null, title: '' })

  // 1. Fetch Client Projects
  const { data: projects = [], isLoading: isProjectsLoading } = useQuery({
    queryKey: ['admin-client-projects'],
    queryFn: () => api.get('/admin/client-projects').then((r) => r.data || []),
  })

  // 2. Fetch Ad Spend Settings
  const { data: adSpendData, isLoading: isAdSpendLoading } = useQuery({
    queryKey: ['admin-ad-spend'],
    queryFn: () => api.get('/admin/ad-spend').then((r) => r.data || { googleAds: 0, metaAds: 0, totalAdSpend: 0 }),
  })

  // Mutations
  const saveProjectMutation = useMutation({
    mutationFn: (payload) => {
      if (payload.id) {
        return api.patch(`/admin/client-projects/${payload.id}`, payload)
      }
      return api.post('/admin/client-projects', payload)
    },
    onSuccess: (_, payload) => {
      qc.invalidateQueries({ queryKey: ['admin-client-projects'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      addToast(payload.id ? 'Client project updated successfully!' : 'New client project created!', 'success')
      setShowProjectModal(false)
      setEditingProject(null)
    },
    onError: (err) => {
      addToast(err?.message || 'Failed to save project. Please check inputs.', 'error')
    },
  })

  const deleteProjectMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/client-projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-client-projects'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      addToast('Project deleted successfully.', 'success')
      setDeleteConfirm({ isOpen: false, id: null, title: '' })
    },
    onError: (err) => {
      addToast(err?.message || 'Failed to delete project.', 'error')
    },
  })

  const updateAdSpendMutation = useMutation({
    mutationFn: (payload) => api.patch('/admin/ad-spend', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-ad-spend'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      addToast('Ad Spend updated and Net Account Balance recalculated!', 'success')
      setShowAdSpendModal(false)
    },
    onError: (err) => {
      addToast(err?.message || 'Failed to update ad spend.', 'error')
    },
  })

  // Calculated Metrics
  const stats = useMemo(() => {
    let totalContractValue = 0
    let totalPaidRevenue = 0
    let totalPendingReceivables = 0
    let inDevCount = 0
    let deliveredCount = 0
    const distinctClients = new Set()

    projects.forEach((p) => {
      const budget = parseMoney(p.budget)
      const received = parseMoney(p.paymentReceived)
      let pending = parseMoney(p.paymentPending)
      if (!pending && budget > received) {
        pending = budget - received
      }

      totalContractValue += budget
      totalPaidRevenue += received
      totalPendingReceivables += pending

      if (p.clientName) distinctClients.add(p.clientName.trim().toLowerCase())

      const isDelivered =
        p.status === 'COMPLETED' ||
        p.devStage === 'DEPLOYMENT' ||
        p.devStage === 'COMPLETED' ||
        (p.devStage && p.devStage.includes('Production Launch'))

      if (isDelivered) {
        deliveredCount++
      } else {
        inDevCount++
      }
    })

    const totalAdSpend = adSpendData?.totalAdSpend || 0
    const netBalance = Math.max(0, totalPaidRevenue - totalAdSpend)

    return {
      totalClients: distinctClients.size,
      totalContractValue,
      totalPaidRevenue,
      totalPendingReceivables,
      inDevCount,
      deliveredCount,
      totalAdSpend,
      netBalance,
      googleAds: adSpendData?.googleAds || 0,
      metaAds: adSpendData?.metaAds || 0,
      domainSpend: adSpendData?.domainSpend || 0,
    }
  }, [projects, adSpendData])

  // Filtered Projects
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const isDelivered =
        p.status === 'COMPLETED' ||
        p.devStage === 'DEPLOYMENT' ||
        p.devStage === 'COMPLETED' ||
        (p.devStage && p.devStage.includes('Production Launch'))

      if (deliveryFilter === 'IN_DEV' && isDelivered) return false
      if (deliveryFilter === 'DELIVERED' && !isDelivered) return false

      if (paymentFilter !== 'ALL') {
        const pStatus = p.paymentStatus || 'PENDING'
        if (pStatus !== paymentFilter) return false
      }

      if (search.trim()) {
        const q = search.toLowerCase()
        const matchClient = p.clientName?.toLowerCase().includes(q)
        const matchTitle = p.projectTitle?.toLowerCase().includes(q)
        const matchType = p.projectType?.toLowerCase().includes(q)
        const matchContact = p.clientContact?.toLowerCase().includes(q)
        if (!matchClient && !matchTitle && !matchType && !matchContact) return false
      }

      return true
    })
  }, [projects, deliveryFilter, paymentFilter, search])

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center font-bold">
                <FolderKanban className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 font-heading tracking-tight">
                  Client Projects &amp; Commercial Accounts
                </h1>
                <p className="text-xs text-gray-500 font-medium mt-0.5">
                  Client contracts, revenues, pending receivables, ad spend, and delivery lifecycle.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => setShowAdSpendModal(true)}
              className="px-3.5 py-2.5 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200/80 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs"
              title="Track money spent on Google & Meta Ads"
            >
              <Megaphone className="w-4 h-4 text-purple-600" />
              <span>Track Ads Spend</span>
            </button>

            <Link
              to="/admin/company-development"
              className="px-3.5 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
              title="Open Internal Dev Stages, Tasks &amp; Daily Work Logs"
            >
              <Code2 className="w-4 h-4 text-gray-600" />
              <span>Company Dev Tracker</span>
            </Link>

            <button
              onClick={() => {
                setEditingProject(null)
                setShowProjectModal(true)
              }}
              className="px-4 py-2.5 bg-brand-blue hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Client Project</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Executive Financial & Accounts Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Paid Revenue */}
        <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Total Paid Revenue</span>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-black text-emerald-900 mt-2 font-mono">
            ₹{stats.totalPaidRevenue.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-emerald-600 font-medium mt-1">Cash received from client payments</p>
        </div>

        {/* Pending Receivables */}
        <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending Receivables</span>
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-black text-amber-900 mt-2 font-mono">
            ₹{stats.totalPendingReceivables.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-amber-600 font-medium mt-1">Due amount awaiting collection</p>
        </div>

        {/* Total Contract Value */}
        <div className="bg-blue-50/60 border border-blue-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">Total Contract Value</span>
            <span className="w-8 h-8 rounded-lg bg-blue-100 text-brand-blue flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-black text-blue-900 mt-2 font-mono">
            ₹{stats.totalContractValue.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-blue-600 font-medium mt-1">Combined budget of all client projects</p>
        </div>

        {/* Total Ad & Domain Spend */}
        <div className="bg-purple-50/60 border border-purple-200/80 rounded-2xl p-5 shadow-xs relative group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Ads &amp; Domain Spend</span>
            <button
              onClick={() => setShowAdSpendModal(true)}
              className="text-[10px] font-bold text-purple-700 bg-purple-100 hover:bg-purple-200 px-2 py-0.5 rounded-md cursor-pointer transition-colors"
            >
              Update
            </button>
          </div>
          <p className="text-2xl font-black text-purple-900 mt-2 font-mono">
            ₹{stats.totalAdSpend.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-purple-600 font-medium mt-1">
            Google: ₹{stats.googleAds.toLocaleString('en-IN')} • Meta: ₹{stats.metaAds.toLocaleString('en-IN')} • Domain: ₹{stats.domainSpend.toLocaleString('en-IN')}
          </p>
        </div>

        {/* Net SnapTech Account Balance */}
        <div className="bg-linear-to-br from-slate-900 to-blue-950 text-white rounded-2xl p-5 shadow-sm border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">SnapTech Net Account</span>
            <span className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-300 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2 font-mono">
            ₹{stats.netBalance.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-slate-300 font-medium mt-1">Paid Revenue − Ad Expenses</p>
        </div>
      </div>

      {/* ── Project Delivery Lifecycle Breakdown ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-blue" />
            <h2 className="text-sm font-bold text-gray-900 font-heading">
              Project Delivery &amp; Pipeline Status
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-blue-700">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              In Development: <strong className="font-mono text-sm">{stats.inDevCount}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Delivered / Completed: <strong className="font-mono text-sm">{stats.deliveredCount}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-400" />
              Active Clients: <strong className="font-mono text-sm">{stats.totalClients}</strong>
            </span>
          </div>
        </div>

        {/* Visual delivery ratio bar */}
        <div className="mt-4">
          <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex shadow-inner">
            {projects.length > 0 ? (
              <>
                <div
                  className="bg-blue-500 transition-all duration-500"
                  style={{ width: `${(stats.inDevCount / projects.length) * 100}%` }}
                  title={`In Development: ${stats.inDevCount}`}
                />
                <div
                  className="bg-emerald-500 transition-all duration-500"
                  style={{ width: `${(stats.deliveredCount / projects.length) * 100}%` }}
                  title={`Delivered / Completed: ${stats.deliveredCount}`}
                />
              </>
            ) : (
              <div className="h-full w-full bg-gray-100 flex items-center justify-center text-[10px] text-gray-400">
                No client projects added yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Filter & Search Toolbar ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by client, project title, phone, or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Delivery Filter */}
          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none text-gray-700"
          >
            <option value="ALL">All Delivery Stages ({projects.length})</option>
            <option value="IN_DEV">In Development ({stats.inDevCount})</option>
            <option value="DELIVERED">Delivered / Completed ({stats.deliveredCount})</option>
          </select>

          {/* Payment Status Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none text-gray-700"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PENDING">Pending Payment</option>
            <option value="ADVANCE_PAID">Advance Paid</option>
            <option value="PARTIAL">Partial Payment</option>
            <option value="FULLY_PAID">Fully Paid</option>
          </select>
        </div>
      </div>

      {/* ── Client Projects Table ── */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        {isProjectsLoading ? (
          <div className="py-16 text-center space-y-3">
            <Loader2 className="w-7 h-7 text-brand-blue animate-spin mx-auto" />
            <p className="text-xs text-gray-500 font-medium">Loading client projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
              <FolderKanban className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-gray-700">No client projects found</p>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              {search || deliveryFilter !== 'ALL' || paymentFilter !== 'ALL'
                ? 'Try adjusting your search terms or filter selections.'
                : 'Get started by creating your first client project contract.'}
            </p>
            <button
              onClick={() => {
                setEditingProject(null)
                setShowProjectModal(true)
              }}
              className="mt-2 px-4 py-2 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Client Project</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/75 border-b border-gray-200 text-gray-500 uppercase tracking-wider font-bold text-[10px]">
                  <th className="py-3.5 px-4">Client &amp; Company</th>
                  <th className="py-3.5 px-4">Project &amp; Service</th>
                  <th className="py-3.5 px-4">Total Budget</th>
                  <th className="py-3.5 px-4">Paid Received</th>
                  <th className="py-3.5 px-4">Pending Due</th>
                  <th className="py-3.5 px-4">Payment Status</th>
                  <th className="py-3.5 px-4">Delivery Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProjects.map((p) => {
                  const budgetNum = parseMoney(p.budget)
                  const receivedNum = parseMoney(p.paymentReceived)
                  let pendingNum = parseMoney(p.paymentPending)
                  if (!pendingNum && budgetNum > receivedNum) {
                    pendingNum = budgetNum - receivedNum
                  }

                  const isDelivered =
                    p.status === 'COMPLETED' ||
                    p.devStage === 'DEPLOYMENT' ||
                    p.devStage === 'COMPLETED' ||
                    (p.devStage && p.devStage.includes('Production Launch'))

                  const paymentBadge = PAYMENT_STATUS_OPTS.find((x) => x.value === p.paymentStatus) || {
                    label: p.paymentStatus || 'Pending',
                    color: 'bg-gray-100 text-gray-700 border-gray-200',
                  }

                  return (
                    <tr key={p.id} className="hover:bg-blue-50/30 transition-colors group">
                      {/* Client info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-gray-900 text-sm">{p.clientName || 'Unnamed Client'}</div>
                        {p.clientContact && (
                          <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                            <span>📞 {p.clientContact}</span>
                          </div>
                        )}
                      </td>

                      {/* Project info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-brand-blue">{p.projectTitle || 'Untitled Project'}</div>
                        <div className="text-[10px] text-gray-400 font-medium mt-0.5">
                          {p.projectType || 'Website Development'}
                          {p.deadline && (
                            <span className="ml-1.5 text-gray-500 font-mono">
                              • Due: {new Date(p.deadline).toLocaleDateString('en-IN')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Total Budget */}
                      <td className="py-3.5 px-4 font-mono font-bold text-gray-900 text-sm">
                        ₹{budgetNum.toLocaleString('en-IN')}
                      </td>

                      {/* Paid Received */}
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 text-sm">
                        ₹{receivedNum.toLocaleString('en-IN')}
                      </td>

                      {/* Pending Due */}
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-800 text-sm">
                        ₹{pendingNum.toLocaleString('en-IN')}
                      </td>

                      {/* Payment Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${paymentBadge.color}`}
                        >
                          {paymentBadge.label}
                        </span>
                      </td>

                      {/* Delivery Status */}
                      <td className="py-3.5 px-4">
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Delivered / Live
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-brand-blue border border-blue-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                            In Development
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to="/admin/company-development"
                            className="p-1.5 text-gray-400 hover:text-brand-blue hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Open in Technical Dev Tracker"
                          >
                            <Code2 className="w-4 h-4" />
                          </Link>

                          <button
                            onClick={() => {
                              setEditingProject(p)
                              setShowProjectModal(true)
                            }}
                            className="p-1.5 text-gray-400 hover:text-brand-blue hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Project & Financials"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                isOpen: true,
                                id: p.id,
                                title: `${p.clientName} - ${p.projectTitle}`,
                              })
                            }
                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Project"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Add / Edit Project Modal ── */}
      {showProjectModal && (
        <ProjectModal
          initial={editingProject}
          onClose={() => {
            setShowProjectModal(false)
            setEditingProject(null)
          }}
          onSave={(payload) => saveProjectMutation.mutate(payload)}
          isLoading={saveProjectMutation.isPending}
        />
      )}

      {/* ── Ad Spend Tracker Modal ── */}
      {showAdSpendModal && (
        <AdSpendModal
          initial={adSpendData}
          onClose={() => setShowAdSpendModal(false)}
          onSave={(payload) => updateAdSpendMutation.mutate(payload)}
          isLoading={updateAdSpendMutation.isPending}
        />
      )}

      {/* ── Delete Confirmation ── */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Delete Client Project"
        message={`Are you sure you want to delete "${deleteConfirm.title}"? This will remove all linked tasks and logs.`}
        confirmText="Delete Project"
        variant="danger"
        isLoading={deleteProjectMutation.isPending}
        onConfirm={() => deleteProjectMutation.mutate(deleteConfirm.id)}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null, title: '' })}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────
// ProjectModal — Create & Update Client Project & Financials
// ─────────────────────────────────────────────────────────────────
function ProjectModal({ initial, onClose, onSave, isLoading }) {
  const [clientName, setClientName] = useState(initial?.clientName || '')
  const [clientContact, setClientContact] = useState(initial?.clientContact || '')
  const [projectTitle, setProjectTitle] = useState(initial?.projectTitle || '')
  const [projectType, setProjectType] = useState(initial?.projectType || 'Website Development')
  const [budget, setBudget] = useState(initial?.budget || '')
  const [paymentReceived, setPaymentReceived] = useState(initial?.paymentReceived || '')
  const [paymentPending, setPaymentPending] = useState(initial?.paymentPending || '')
  const [paymentStatus, setPaymentStatus] = useState(initial?.paymentStatus || 'PENDING')
  const [isDelivered, setIsDelivered] = useState(
    initial?.status === 'COMPLETED' ||
      initial?.devStage === 'DEPLOYMENT' ||
      initial?.devStage === 'COMPLETED' ||
      (initial?.devStage && initial?.devStage.includes('Production Launch'))
  )
  const [deadline, setDeadline] = useState(
    initial?.deadline ? new Date(initial.deadline).toISOString().split('T')[0] : ''
  )
  const [startDate, setStartDate] = useState(
    initial?.startDate
      ? new Date(initial.startDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  )
  const [notes, setNotes] = useState(initial?.notes || '')

  // Auto-calculate pending when budget or received changes
  const handleBudgetChange = (val) => {
    setBudget(val)
    const b = parseMoney(val)
    const r = parseMoney(paymentReceived)
    if (b >= r) {
      setPaymentPending(String(b - r))
    }
  }

  const handleReceivedChange = (val) => {
    setPaymentReceived(val)
    const b = parseMoney(budget)
    const r = parseMoney(val)
    if (b >= r) {
      setPaymentPending(String(b - r))
    }
    if (r > 0 && r < b) setPaymentStatus('PARTIAL')
    else if (r >= b && b > 0) setPaymentStatus('FULLY_PAID')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!clientName.trim() || !projectTitle.trim()) return

    const payload = {
      ...(initial?.id && { id: initial.id }),
      clientName: clientName.trim(),
      clientContact: clientContact.trim(),
      projectTitle: projectTitle.trim(),
      projectType,
      budget: String(budget),
      paymentReceived: String(paymentReceived),
      paymentPending: String(paymentPending),
      paymentStatus,
      status: isDelivered ? 'COMPLETED' : 'IN_PROGRESS',
      devStage: isDelivered ? '7. Live Production Launch' : initial?.devStage || '3. Frontend Coding',
      startDate: startDate ? new Date(startDate) : new Date(),
      deadline: deadline ? new Date(deadline) : new Date(Date.now() + 14 * 86400000),
      notes: notes.trim(),
    }

    onSave(payload)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-gray-150 my-8 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900 font-heading">
              {initial ? 'Edit Client Project & Financials' : 'New Client Project'}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">Enter client contract value, payments, and delivery stage.</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Client / Business Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mr. Chandrashekhar Panecha"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Client Contact (Phone / Email)</label>
              <input
                type="text"
                placeholder="e.g. +91 89551 55555"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Project Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Economic Courier Bhilwara"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Project / Service Type</label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue"
              >
                {PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Financials Row */}
          <div className="bg-blue-50/40 border border-blue-100 rounded-xl p-3.5 space-y-3">
            <span className="text-[10px] uppercase font-bold text-brand-blue tracking-wider block">
              Financial Contract &amp; Payment Status
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1">Total Budget (₹)</label>
                <input
                  type="text"
                  placeholder="25000"
                  value={budget}
                  onChange={(e) => handleBudgetChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono font-bold border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-brand-blue"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-emerald-700 block mb-1">Payment Received (₹)</label>
                <input
                  type="text"
                  placeholder="15000"
                  value={paymentReceived}
                  onChange={(e) => handleReceivedChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono font-bold text-emerald-800 border border-emerald-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-amber-700 block mb-1">Payment Pending (₹)</label>
                <input
                  type="text"
                  placeholder="10000"
                  value={paymentPending}
                  onChange={(e) => setPaymentPending(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono font-bold text-amber-800 border border-amber-200 rounded-lg bg-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-brand-blue"
                >
                  {PAYMENT_STATUS_OPTS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1">Delivery Stage</label>
                <button
                  type="button"
                  onClick={() => setIsDelivered(!isDelivered)}
                  className={`w-full px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    isDelivered
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-blue-100 text-brand-blue border-blue-300'
                  }`}
                >
                  {isDelivered ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      Delivered / Completed
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                      In Development (Active)
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Dates & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Target Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-700 block mb-1">Notes &amp; Remarks</label>
            <textarea
              rows={2}
              placeholder="e.g. 50% advance received via UPI, remaining on live deployment."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-brand-blue hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{initial ? 'Save Changes' : 'Create Project'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────
// AdSpendModal — Track Google & Meta Ads Expenses
// ─────────────────────────────────────────────────────────────────
function AdSpendModal({ initial, onClose, onSave, isLoading }) {
  const [googleAds, setGoogleAds] = useState(initial?.googleAds ?? '')
  const [metaAds, setMetaAds] = useState(initial?.metaAds ?? '')
  const [domainSpend, setDomainSpend] = useState(initial?.domainSpend ?? '')
  const [notes, setNotes] = useState(initial?.notes || '')

  const g = parseMoney(googleAds)
  const m = parseMoney(metaAds)
  const d = parseMoney(domainSpend)
  const total = g + m + d

  const handleSave = (e) => {
    e.preventDefault()
    onSave({
      googleAds: g,
      metaAds: m,
      domainSpend: d,
      totalAdSpend: total,
      notes: notes.trim(),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-150 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-purple-600" />
            <h3 className="text-base font-bold text-gray-900 font-heading">Marketing &amp; Ads Expense Tracker</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <p className="text-xs text-gray-500">
            Enter your total money spent on advertising campaigns. The system automatically subtracts this from paid revenue to show your net SnapTech account balance.
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Google Ads Spend (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 5000"
                value={googleAds}
                onChange={(e) => setGoogleAds(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Meta Ads Spend (Facebook &amp; Instagram) (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 8000"
                value={metaAds}
                onChange={(e) => setMetaAds(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Domain Buy / Hosting Spend (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 1200"
                value={domainSpend}
                onChange={(e) => setDomainSpend(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="bg-purple-50/60 border border-purple-200 rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs font-bold text-purple-900">Total Calculated Expense:</span>
              <span className="text-sm font-mono font-black text-purple-900">
                ₹{total.toLocaleString('en-IN')}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Campaign Notes / Remarks</label>
              <textarea
                rows={2}
                placeholder="e.g. Lead generation campaign for Bhilwara region."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50/50 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Save Ad Spend</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
