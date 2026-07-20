'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ChevronLeft, 
  PlusCircle, 
  Calendar, 
  DollarSign, 
  Link as LinkIcon,
  Download
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { api, BASE_URL } from '@/lib/api';
import { Campaign, TrackedPost } from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

const SENTIMENT_COLORS = ['#10B981', '#64748B', '#EF4444'];
const ENGAGEMENT_COLORS = ['#8B5CF6', '#A78BFA', '#10B981', '#3B82F6'];

const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: '#0E0D1B',
    border: '1px solid #1B182F',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#F5F3FF',
  },
  itemStyle: { color: '#F5F3FF' },
  labelStyle: { color: '#8E8AA7', fontWeight: 700 },
};

export default function CampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useAuthStore();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Link capture modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [campaignInfId, setCampaignInfId] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Comparison benchmark data
  const [selectedPostIdForCompare, setSelectedPostIdForCompare] = useState<number | null>(null);
  const [comparisonData, setComparisonData] = useState<any | null>(null);
  const [isLoadingCompare, setIsLoadingCompare] = useState(false);
  const [isCompilingReport, setIsCompilingReport] = useState(false);

  // Fetch campaign details
  const loadCampaign = async () => {
    try {
      setIsLoading(true);
      const data = await api.get<Campaign>(`/campaigns/${id}/`);
      setCampaign(data);
    } catch (err) {
      console.error('Failed to load campaign:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCampaign();
  }, [id]);

  // Load comparison data when selected post changes
  useEffect(() => {
    async function loadComparison() {
      if (!selectedPostIdForCompare) return;
      try {
        setIsLoadingCompare(true);
        const data = await api.get<any>(`/campaigns/compare-post/${selectedPostIdForCompare}/`);
        setComparisonData(data);
      } catch (err) {
        console.error('Failed to load comparison benchmarks:', err);
        setComparisonData(null);
      } finally {
        setIsLoadingCompare(false);
      }
    }
    loadComparison();
  }, [selectedPostIdForCompare]);

  // Link capture handler
  const handleCaptureLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignInfId) return;

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await api.post(`/campaigns/${id}/capture_link/`, {
        campaign_influencer_id: Number(campaignInfId),
        post_url: postUrl
      });

      setPostUrl('');
      setCampaignInfId('');
      setIsModalOpen(false);
      
      // Reload campaign data
      await loadCampaign();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to capture post URL.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Trigger PDF Report Download
  const handleDownloadPDF = async () => {
    try {
      setIsCompilingReport(true);
      // Trigger API endpoint which compiles PDF
      const report = await api.post<{id: number}>('/reports/', {
        campaign_id: Number(id)
      });
      
      // Poll report compilation status
      if (report && report.id) {
        let attempts = 0;
        const maxAttempts = 30; // 30 seconds max
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await api.get<{status: string}>(`/reports/${report.id}/status/`);
            if (statusRes.status === 'COMPLETED') {
              clearInterval(pollInterval);
              setIsCompilingReport(false);
              window.open(`${BASE_URL}/reports/${report.id}/download/?token=${token || ''}`, '_blank');
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              setIsCompilingReport(false);
              alert('PDF compilation failed. System-wide HTML backup of report is available on the Reports page.');
            }
          } catch (e) {
            clearInterval(pollInterval);
            setIsCompilingReport(false);
            alert('Failed checking report compile status.');
          }
        }, 1000);
      }
    } catch (err) {
      console.error('Failed to compile PDF report:', err);
      setIsCompilingReport(false);
      alert('PDF compilation failed. Report HTML backup remains available in server logs.');
    }
  };

  if (isLoading) {
    return <div className="text-center py-12 text-brand-muted">Loading campaign details...</div>;
  }

  if (!campaign) {
    return <div className="text-center py-12 text-brand-muted">Campaign not found.</div>;
  }

  // Compile all tracked posts across influencers
  interface PostWithCreator extends TrackedPost {
    creator_name: string;
  }
  const allPosts: PostWithCreator[] = [];
  campaign.campaign_influencers.forEach(ci => {
    if (ci.tracked_posts) {
      ci.tracked_posts.forEach(p => {
        allPosts.push({
          ...p,
          creator_name: ci.influencer.display_name
        });
      });
    }
  });

  return (
    <div className="space-y-8">
      {/* Header Back & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link 
            href="/campaigns" 
            className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1 mb-2"
          >
            <ChevronLeft size={16} /> Campaigns list
          </Link>
          <h1 className="text-2xl font-bold text-brand-text">{campaign.name}</h1>
          <div className="flex gap-4 mt-2 text-xs text-brand-muted">
            <span className="flex items-center gap-1"><Calendar size={14} /> {campaign.start_date} to {campaign.end_date}</span>
            <span className="flex items-center gap-1"><DollarSign size={14} /> Budget: ${Number(campaign.budget).toLocaleString()}</span>
          </div>
        </div>

        <div className="flex gap-3">
          <Button 
            variant="secondary"
            onClick={handleDownloadPDF}
            isLoading={isCompilingReport}
            disabled={isCompilingReport}
            className="inline-flex items-center gap-2"
          >
            <Download size={14} /> {isCompilingReport ? 'Compiling PDF...' : 'Download PDF Report'}
          </Button>
          <Button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2"
          >
            <PlusCircle size={14} /> Capture Post Link
          </Button>
        </div>

      </div>

      {/* Deliverables grid table */}
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
          Tracked Sponsored Posts
        </h3>

        {allPosts.length === 0 ? (
          <div className="text-center py-8 text-brand-muted text-xs">
            No sponsored posts tracked yet. Paste a link to start auditing views and comments sentiment!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-brand-border text-xxs uppercase tracking-wider text-brand-muted font-bold">
                  <th className="pb-3">Creator</th>
                  <th className="pb-3">Platform</th>
                  <th className="pb-3">Post Link</th>
                  <th className="pb-3 text-right">Views</th>
                  <th className="pb-3 text-right">Likes</th>
                  <th className="pb-3 text-right">Comments</th>
                  <th className="pb-3 text-right">Sentiment (Pos/Neg)</th>
                  <th className="pb-3 text-center">Benchmarks</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-brand-border">
                {allPosts.map((p) => {
                  const totalSent = p.sentiment_positive + p.sentiment_negative;
                  const posPct = totalSent > 0 ? Math.round((p.sentiment_positive / totalSent) * 100) : 0;
                  
                  return (
                    <tr key={p.id} className="hover:bg-brand-card/50">
                      <td className="py-3 font-semibold text-brand-text">{p.creator_name}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded text-xxs font-bold ${
                          p.platform === 'IG' ? 'bg-pink-500/10 text-pink-500' :
                          p.platform === 'TT' ? 'bg-black text-brand-text border border-brand-border' :
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {p.platform}
                        </span>
                      </td>
                      <td className="py-3">
                        <a 
                          href={p.post_url} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-brand-primary hover:underline inline-flex items-center gap-1"
                        >
                          View Link <LinkIcon size={12} />
                        </a>
                      </td>
                      <td className="py-3 text-right font-bold text-brand-text">{p.views.toLocaleString()}</td>
                      <td className="py-3 text-right text-brand-muted">{p.likes.toLocaleString()}</td>
                      <td className="py-3 text-right text-brand-muted">{p.comments_count.toLocaleString()}</td>
                      <td className="py-3 text-right font-bold">
                        <span className="text-sentiment-pos">{posPct}% Pos</span> /{' '}
                        <span className="text-sentiment-neg">{totalSent > 0 ? 100 - posPct : 0}% Neg</span>
                      </td>
                      <td className="py-3 text-center">
                        <button
                          onClick={() => setSelectedPostIdForCompare(p.id)}
                          className="px-2 py-1 bg-brand-border hover:bg-brand-primary hover:text-brand-bg rounded font-semibold text-xxs transition-colors"
                        >
                          Compare
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Benchmark comparison drawer */}
      {selectedPostIdForCompare && (
        <Card className="space-y-4 border-brand-primary/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Sponsored post vs. Organic baseline benchmarks
            </h3>
            <button 
              onClick={() => setSelectedPostIdForCompare(null)}
              className="text-xxs font-bold text-sentiment-neg hover:underline"
            >
              Close Comparison
            </button>
          </div>

          {isLoadingCompare ? (
            <div className="text-center py-6 text-brand-muted text-xs">Loading baseline data...</div>
          ) : comparisonData ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <div className="p-4 bg-brand-bg rounded-xl border border-brand-border">
                  <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Views comparison</div>
                  <div className="text-lg font-extrabold text-brand-text mt-1">
                    {comparisonData.benchmarks.avg_views ? comparisonData.benchmarks.avg_views.toLocaleString() : '0'} (avg)
                  </div>
                  <div className={`text-xs font-bold mt-2 ${comparisonData.views_diff_pct >= 0 ? 'text-brand-primary' : 'text-sentiment-neg'}`}>
                    {comparisonData.views_diff_pct >= 0 ? '+' : ''}{comparisonData.views_diff_pct}% vs baseline
                  </div>
                </div>

                <div className="p-4 bg-brand-bg rounded-xl border border-brand-border">
                  <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Likes comparison</div>
                  <div className="text-lg font-extrabold text-brand-text mt-1">
                    {comparisonData.benchmarks.avg_likes ? comparisonData.benchmarks.avg_likes.toLocaleString() : '0'} (avg)
                  </div>
                  <div className={`text-xs font-bold mt-2 ${comparisonData.likes_diff_pct >= 0 ? 'text-brand-primary' : 'text-sentiment-neg'}`}>
                    {comparisonData.likes_diff_pct >= 0 ? '+' : ''}{comparisonData.likes_diff_pct}% vs baseline
                  </div>
                </div>

                <div className="p-4 bg-brand-bg rounded-xl border border-brand-border">
                  <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Engagement comparison</div>
                  <div className="text-lg font-extrabold text-brand-text mt-1">
                    {comparisonData.benchmarks.avg_engagement_total ? comparisonData.benchmarks.avg_engagement_total.toLocaleString() : '0.00'} (avg)
                  </div>
                  <div className={`text-xs font-bold mt-2 ${comparisonData.engagement_diff_pct >= 0 ? 'text-brand-primary' : 'text-sentiment-neg'}`}>
                    {comparisonData.engagement_diff_pct >= 0 ? '+' : ''}{comparisonData.engagement_diff_pct}% vs baseline
                  </div>
                </div>
              </div>

              {/* Sample Size Info / Warning */}
              <div className="flex justify-between items-center bg-brand-bg/50 border border-brand-border/40 rounded-xl px-4 py-2 text-[10px] text-brand-muted">
                <span>
                  Evaluated baseline averages calculated from <strong className="text-brand-text">{comparisonData.benchmarks.posts_count || 0}</strong> organic influencer posts.
                </span>
                {(!comparisonData.benchmarks.posts_count || comparisonData.benchmarks.posts_count < 10) && (
                  <span className="text-yellow-500 font-bold flex items-center gap-1.5">
                    <AlertTriangle size={12} /> Low sample size (minimum 10 recommended)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-brand-border/40">
                {/* Sponsored Post Comments */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand-primary animate-pulse"></span>
                    Sponsored Post Comments Feedback
                  </h4>
                  <div className="bg-brand-bg border border-brand-border rounded-xl p-4 max-h-[300px] overflow-y-auto space-y-3 divide-y divide-brand-border/30">
                    {(!comparisonData.sponsored_comments || comparisonData.sponsored_comments.length === 0) ? (
                      <div className="text-xxs text-brand-muted py-4 text-center">No comments logged yet for this post.</div>
                    ) : (
                      comparisonData.sponsored_comments.map((c: any, index: number) => (
                        <div key={index} className={`pt-2.5 ${index === 0 ? 'pt-0' : ''} space-y-1`}>
                          <div className="flex justify-between items-center text-xxs font-bold text-brand-muted">
                            <span className="flex items-center gap-1.5 truncate max-w-[80%]">
                              <span className="truncate">@{c.author_handle}</span>
                              {c.created_at && (
                                <span className="font-normal text-[9px] opacity-75 flex-shrink-0">
                                  • {new Date(c.created_at).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                                </span>
                              )}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              c.sentiment === 'POS' ? 'bg-sentiment-pos/10 text-sentiment-pos' :
                              c.sentiment === 'NEG' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
                              'bg-brand-border/20 text-brand-muted'
                            }`}>
                              {c.sentiment}
                            </span>
                          </div>
                          <p className="text-xs text-brand-text/95">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Organic Post Comments */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand-muted"></span>
                    Organic Baseline Comments
                  </h4>
                  <div className="bg-brand-bg border border-brand-border rounded-xl p-4 max-h-[300px] overflow-y-auto space-y-3 divide-y divide-brand-border/30">
                    {(!comparisonData.organic_comments || comparisonData.organic_comments.length === 0) ? (
                      <div className="text-xxs text-brand-muted py-4 text-center">No organic baseline comments found.</div>
                    ) : (
                      comparisonData.organic_comments.map((c: any, index: number) => (
                        <div key={index} className={`pt-2.5 ${index === 0 ? 'pt-0' : ''} space-y-1`}>
                          <div className="flex justify-between items-center text-xxs font-bold text-brand-muted">
                            <span className="flex items-center gap-1.5 truncate max-w-[80%]">
                              <span className="truncate">@{c.author_handle}</span>
                              {c.created_at && (
                                <span className="font-normal text-[9px] opacity-75 flex-shrink-0">
                                  • {new Date(c.created_at).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                                </span>
                              )}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              c.sentiment === 'POS' ? 'bg-sentiment-pos/10 text-sentiment-pos' :
                              c.sentiment === 'NEG' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
                              'bg-brand-border/20 text-brand-muted'
                            }`}>
                              {c.sentiment}
                            </span>
                          </div>
                          <p className="text-xs text-brand-text/95">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-sentiment-neg">No benchmarks could be compiled. Ensure the creator has organic metrics.</div>
          )}

        </Card>
      )}

      {/* Campaign Analytics Charts */}
      {(() => {
        const sentimentAgg = allPosts.reduce(
          (acc, p) => ({
            positive: acc.positive + p.sentiment_positive,
            neutral: acc.neutral + p.sentiment_neutral,
            negative: acc.negative + p.sentiment_negative,
          }),
          { positive: 0, neutral: 0, negative: 0 }
        );
        const hasSentiment = sentimentAgg.positive + sentimentAgg.neutral + sentimentAgg.negative > 0;
        const sentimentPieData = hasSentiment
          ? [
              { name: 'Positive', value: sentimentAgg.positive },
              { name: 'Neutral', value: sentimentAgg.neutral },
              { name: 'Negative', value: sentimentAgg.negative },
            ]
          : [
              { name: 'Positive', value: 62 },
              { name: 'Neutral', value: 25 },
              { name: 'Negative', value: 13 },
            ];

        const engagementAgg = allPosts.reduce(
          (acc, p) => ({
            views: acc.views + p.views,
            likes: acc.likes + p.likes,
            comments: acc.comments + p.comments_count,
            shares: acc.shares + p.shares,
          }),
          { views: 0, likes: 0, comments: 0, shares: 0 }
        );
        const hasEngagement = engagementAgg.views + engagementAgg.likes + engagementAgg.comments + engagementAgg.shares > 0;
        const engagementBarData = hasEngagement
          ? [
              { name: 'Views', value: engagementAgg.views },
              { name: 'Likes', value: engagementAgg.likes },
              { name: 'Comments', value: engagementAgg.comments },
              { name: 'Shares', value: engagementAgg.shares },
            ]
          : [
              { name: 'Views', value: 42500 },
              { name: 'Likes', value: 3200 },
              { name: 'Comments', value: 780 },
              { name: 'Shares', value: 450 },
            ];

        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sentiment Distribution Pie Chart */}
            <ChartWrapper
              title="Sentiment Distribution"
              subtitle={hasSentiment ? 'Aggregated from tracked posts' : 'Sample data — capture posts to populate'}
              height={300}
            >
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={sentimentPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="#0E0D1B"
                    strokeWidth={2}
                  >
                    {sentimentPieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={SENTIMENT_COLORS[index % SENTIMENT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...chartTooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartWrapper>

            {/* Engagement Overview Bar Chart */}
            <ChartWrapper
              title="Engagement Overview"
              subtitle={hasEngagement ? 'Totals across all tracked posts' : 'Sample data — capture posts to populate'}
              height={300}
            >
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={engagementBarData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1B182F" />
                  <XAxis dataKey="name" tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
                  <YAxis tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
                  <Tooltip {...chartTooltipStyle} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} name="Total">
                    {engagementBarData.map((_, index) => (
                      <Cell key={`bar-${index}`} fill={ENGAGEMENT_COLORS[index % ENGAGEMENT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWrapper>
          </div>
        );
      })()}

      {/* Link capture modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Capture Sponsored Post"
      >
        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-lg mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleCaptureLink} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Select Assigned Creator
            </label>
            <select
              required
              value={campaignInfId}
              onChange={(e) => setCampaignInfId(e.target.value)}
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            >
              <option value="">Choose creator...</option>
              {campaign.campaign_influencers.map(ci => (
                <option key={ci.id} value={ci.id}>
                  {ci.influencer.display_name} (fee: ${ci.fee})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Post Link / URL
            </label>
            <input
              type="text"
              required
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="e.g. https://www.instagram.com/p/C123xyz/"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
            <p className="text-xxs text-brand-muted mt-1 leading-normal">
              Provide a direct link to the live deliverable. Runs comment analysis and pulls metrics.
            </p>
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            className="w-full py-2.5 text-sm font-bold mt-2"
          >
            Capture Link & Start Audit
          </Button>
        </form>
      </Modal>
    </div>
  );
}
