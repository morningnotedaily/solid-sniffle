import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ForgeReconciler, {
  Box,
  Stack,
  Inline,
  Heading,
  Text,
  Button,
  Lozenge,
  Textfield,
  Select,
  SectionMessage,
  Spinner,
  DonutChart,
  Tag,
  CodeBlock,
  LinkButton,
  Tooltip
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

const STATUS_FILTERS = [
  { label: 'All decisions', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Needs reconfirmation', value: 'risk' },
  { label: 'Superseded', value: 'superseded' },
  { label: 'Reversed', value: 'reversed' }
];

const LOZENGE = {
  active: 'success',
  superseded: 'default',
  reversed: 'danger'
};

function fmtDate(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return '';
  }
}

const StatTile = ({ label, value, tone }) => (
  <Box padding="space.150" xcss={{ borderWidth: '1px', borderStyle: 'solid', borderColor: 'color.border', borderRadius: 'border.radius.200', minWidth: '150px' }}>
    <Stack space="space.0">
      <Text size="large" weight="bold" color={tone || 'color.text'}>
        {String(value)}
      </Text>
      <Text size="small" color="color.text.subtlest">
        {label}
      </Text>
    </Stack>
  </Box>
);

const DecisionRow = ({ decision, onOpen, onConfirm }) => (
  <Box
    padding="space.150"
    xcss={{ borderWidth: '1px', borderStyle: 'solid', borderColor: 'color.border', borderRadius: 'border.radius.200' }}
  >
    <Stack space="space.075">
      <Inline spread="space-between" alignBlock="center">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={LOZENGE[decision.status] || 'default'}>
            {decision.status === 'reversed'
              ? 'Reversed'
              : decision.status === 'superseded'
                ? 'Superseded'
                : 'Active'}
          </Lozenge>
          <Text weight="medium" size="small">
            {decision.issueKey}
          </Text>
          <Text size="small" color="color.text.subtlest">
            {`${decision.authorName} · ${fmtDate(decision.createdAt)}`}
          </Text>
          {decision.risk !== 'none' ? (
            <Tag text={decision.risk === 'reversed' ? 'overturned' : 'needs reconfirmation'} color="red" />
          ) : null}
        </Inline>
        <Inline space="space.050">
          <Button appearance="subtle" onClick={() => onOpen(decision.id)}>
            Details
          </Button>
          {decision.status === 'active' ? (
            <Button appearance="subtle" onClick={() => onConfirm(decision.id)}>
              Confirm
            </Button>
          ) : null}
        </Inline>
      </Inline>
      <Text>{decision.text}</Text>
      {decision.riskReason ? (
        <Text size="small" color="color.text.warning">
          {decision.riskReason}
        </Text>
      ) : null}
    </Stack>
  </Box>
);

const DetailView = ({ detail, onBack, onSetStatus, onConfirm, siteUrl }) => {
  const d = detail.decision;
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Button appearance="subtle" onClick={onBack}>
          ← Back to ledger
        </Button>
        <Text size="small" color="color.text.subtlest">
          {`${d.issueKey}${d.issueSummary ? ` · ${d.issueSummary}` : ''}`}
        </Text>
      </Inline>

      <Heading size="medium">Decision</Heading>
      <Text size="large">{d.text}</Text>

      <Inline space="space.200">
        <Stack space="space.0">
          <Text size="small" color="color.text.subtlest">Status</Text>
          <Text weight="medium">{d.status.charAt(0).toUpperCase() + d.status.slice(1)}</Text>
        </Stack>
        <Stack space="space.0">
          <Text size="small" color="color.text.subtlest">Captured</Text>
          <Text weight="medium">{fmtDate(d.createdAt)}</Text>
        </Stack>
        <Stack space="space.0">
          <Text size="small" color="color.text.subtlest">By</Text>
          <Text weight="medium">{d.authorName}</Text>
        </Stack>
        <Stack space="space.0">
          <Text size="small" color="color.text.subtlest">Source</Text>
          <Text weight="medium">{d.source === 'manual' ? 'Recorded here' : 'Jira comment'}</Text>
        </Stack>
        <Stack space="space.0">
          <Text size="small" color="color.text.subtlest">Confirmations</Text>
          <Text weight="medium">{String(d.confirmations)}</Text>
        </Stack>
      </Inline>

      {d.riskReason ? (
        <SectionMessage appearance="warning" title="This decision needs attention">
          <Text>{d.riskReason}</Text>
        </SectionMessage>
      ) : null}

      <Inline space="space.100">
        {d.status === 'active' ? (
          <Button appearance="primary" onClick={() => onConfirm(d.id)}>
            Still valid
          </Button>
        ) : null}
        {d.status !== 'superseded' ? (
          <Button onClick={() => onSetStatus(d.id, 'superseded')}>Mark superseded</Button>
        ) : null}
        {d.status !== 'active' ? (
          <Button onClick={() => onSetStatus(d.id, null)}>Reopen</Button>
        ) : null}
        {siteUrl ? (
          <LinkButton href={`${siteUrl}/browse/${d.issueKey}`} appearance="subtle">
            {`Open ${d.issueKey}`}
          </LinkButton>
        ) : null}
      </Inline>

      <Heading size="small">Related decisions</Heading>
      {detail.related.length === 0 ? (
        <Text size="small" color="color.text.subtlest">Nothing else touches this topic yet.</Text>
      ) : (
        <Stack space="space.100">
          {detail.related.map((r) => (
            <Box key={r.id} padding="space.100" xcss={{ borderLeftWidth: '2px', borderLeftStyle: 'solid', borderLeftColor: 'color.border' }}>
              <Stack space="space.025">
                <Inline space="space.075">
                  <Text size="small" weight="medium">{r.issueKey}</Text>
                  <Text size="small" color="color.text.subtlest">{`${r.status} · ${fmtDate(r.createdAt)}`}</Text>
                </Inline>
                <Text size="small">{r.text}</Text>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  );
};

const BriefView = ({ brief, onBack }) => (
  <Stack space="space.150">
    <Inline space="space.100" alignBlock="center">
      <Button appearance="subtle" onClick={onBack}>← Back to ledger</Button>
      <Text size="small" color="color.text.subtlest">Paste into a standup note, sprint review or handover doc.</Text>
    </Inline>
    <Heading size="medium">Decision brief</Heading>
    <CodeBlock text={brief} language="markdown" />
  </Stack>
);

const App = () => {
  const [projectKey, setProjectKey] = useState(null);
  const [siteUrl, setSiteUrl] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(STATUS_FILTERS[0]);
  const [detail, setDetail] = useState(null);
  const [briefOpen, setBriefOpen] = useState(false);

  const load = useCallback(async (key) => {
    try {
      const res = await invoke('getOverview', { projectKey: key });
      if (res && res.error) setError(res.error);
      else setData(res);
    } catch (err) {
      setError(String(err && err.message ? err.message : err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    view.getContext().then((ctx) => {
      const key =
        (ctx && ctx.extension && ctx.extension.project && ctx.extension.project.key) ||
        (ctx && ctx.platformContext && ctx.platformContext.projectKey) ||
        null;
      if (!key) {
        setError('Open Threadline from a Jira project page.');
        setLoading(false);
        return;
      }
      setProjectKey(key);
      setSiteUrl((ctx && (ctx.siteUrl || (ctx.platformContext && ctx.platformContext.siteUrl))) || null);
      load(key);
    });
  }, [load]);

  const scan = async () => {
    if (!projectKey) return;
    setScanning(true);
    setError(null);
    try {
      const res = await invoke('scan', { projectKey });
      if (res && res.error) setError(res.error);
      else setData(res);
    } catch (err) {
      setError(String(err && err.message ? err.message : err));
    } finally {
      setScanning(false);
    }
  };

  const confirm = async (id) => {
    const res = await invoke('confirm', { projectKey, id });
    if (res && res.error) setError(res.error);
    else setData(res);
    if (detail) {
      const fresh = await invoke('getDetail', { projectKey, id: detail.decision.id });
      if (fresh && !fresh.error) setDetail(fresh);
    }
  };

  const setStatus = async (id, status) => {
    const res = await invoke('setStatus', { projectKey, id, status });
    if (res && res.error) setError(res.error);
    else setData(res);
    const fresh = await invoke('getDetail', { projectKey, id });
    if (fresh && !fresh.error) setDetail(fresh);
  };

  const openDetail = async (id) => {
    const fresh = await invoke('getDetail', { projectKey, id });
    if (fresh && !fresh.error) {
      setDetail(fresh);
      setBriefOpen(false);
    }
  };

  const visible = useMemo(() => {
    if (!data || !data.decisions) return [];
    const q = query.trim().toLowerCase();
    const rows = data.decisions.filter((d) => {
      if (filter.value === 'risk' && (!d.risk || d.risk === 'none')) return false;
      if (filter.value !== 'all' && filter.value !== 'risk' && d.status !== filter.value) return false;
      if (!q) return true;
      return (
        d.text.toLowerCase().includes(q) ||
        d.issueKey.toLowerCase().includes(q) ||
        String(d.authorName || '').toLowerCase().includes(q)
      );
    });
    // Anything the team needs to act on first, then newest first.
    return rows.sort((a, b) => {
      const rank = (d) => (d.risk && d.risk !== 'none' ? 0 : 1);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      return b.createdAt - a.createdAt;
    });
  }, [data, query, filter]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const s = data.stats;
    return [
      { key: 'Active', value: s.active },
      { key: 'Superseded', value: s.superseded },
      { key: 'Reversed', value: s.reversed }
    ].filter((row) => row.value > 0);
  }, [data]);

  if (loading) {
    return (
      <Box padding="space.400">
        <Inline space="space.150" alignBlock="center">
          <Spinner size="medium" />
          <Text>Opening the decision ledger…</Text>
        </Inline>
      </Box>
    );
  }

  if (error && !data) {
    return (
      <Box padding="space.300">
        <SectionMessage appearance="error" title="Threadline could not load">
          <Text>{error}</Text>
        </SectionMessage>
      </Box>
    );
  }

  const stats = data ? data.stats : { total: 0, active: 0, atRisk: 0, superseded: 0, reversed: 0, scannedIssues: 0 };
  const empty = !data || data.decisions.length === 0;

  return (
    <Box padding="space.300">
      <Stack space="space.300">
        <Inline spread="space-between" alignBlock="center">
          <Stack space="space.050">
            <Heading size="medium">Decision ledger</Heading>
            <Text color="color.text.subtlest">
              {`What ${data && data.projectName ? data.projectName : projectKey} committed to in its comments — and the work that has drifted from it.`}
            </Text>
          </Stack>
          <Inline space="space.100">
            {!empty ? (
              <Button appearance="subtle" onClick={() => { setBriefOpen(true); setDetail(null); }}>
                Decision brief
              </Button>
            ) : null}
            <Button appearance="primary" onClick={scan} isDisabled={scanning}>
              {scanning ? 'Reading comments…' : 'Scan comments'}
            </Button>
          </Inline>
        </Inline>

        {error ? (
          <SectionMessage appearance="error" title="Something went wrong">
            <Text>{error}</Text>
          </SectionMessage>
        ) : null}

        {scanning ? (
          <SectionMessage appearance="information" title="Reading recent issues and comments">
            <Text>Threadline is matching decision language in this project's comment history.</Text>
          </SectionMessage>
        ) : null}

        {empty ? (
          <Stack space="space.150">
            <SectionMessage appearance="information" title="No decisions captured yet">
              <Text>
                Run a scan and Threadline will read this project's issues and comments, pull out the
                statements where the team committed to something, and keep watching new comments as they arrive.
              </Text>
            </SectionMessage>
            <Box>
              <Button appearance="primary" onClick={scan} isDisabled={scanning}>
                {scanning ? 'Reading comments…' : 'Scan this project'}
              </Button>
            </Box>
          </Stack>
        ) : detail ? (
          <DetailView detail={detail} onBack={() => setDetail(null)} onSetStatus={setStatus} onConfirm={confirm} siteUrl={siteUrl} />
        ) : briefOpen ? (
          <BriefView brief={data.brief} onBack={() => setBriefOpen(false)} />
        ) : (
          <Stack space="space.300">
            <Inline space="space.150" shouldWrap>
              <StatTile label="Active decisions" value={stats.active} />
              <StatTile label="Needs reconfirmation" value={stats.atRisk} tone={stats.atRisk ? 'color.text.warning' : 'color.text'} />
              <StatTile label="Superseded" value={stats.superseded} />
              <StatTile label="Issues read" value={stats.scannedIssues} />
            </Inline>

            {stats.atRisk > 0 ? (
              <SectionMessage appearance="warning" title={`${stats.atRisk} decision${stats.atRisk === 1 ? '' : 's'} may no longer reflect the work`}>
                <Text>
                  {`Older commitments are flagged once they pass ${30} days without confirmation, or when a later decision overturns them. Confirm them to clear the flag.`}
                </Text>
              </SectionMessage>
            ) : null}

            <Inline space="space.300" alignBlock="start">
              <Stack space="space.100">
                <Heading size="small">Decision lifecycle</Heading>
                <Text size="small" color="color.text.subtlest">{`${stats.total} commitments captured from ${stats.scannedIssues} issues`}</Text>
                <Box xcss={{ minWidth: '260px' }}>
                  {chartData.length ? (
                    <DonutChart
                      data={chartData}
                      colorAccessor="key"
                      valueAccessor="value"
                      labelAccessor="key"
                      width={300}
                      height={240}
                      innerRadius={62}
                      outerRadius={98}
                      hideMenu
                    />
                  ) : null}
                </Box>
              </Stack>
              <Stack space="space.100">
                <Heading size="small">Most discussed topics</Heading>
                {data.topics.length === 0 ? (
                  <Text size="small" color="color.text.subtlest">No topic reached more than one decision.</Text>
                ) : (
                  <Inline space="space.075" shouldWrap>
                    {data.topics.map((t) => (
                      <Tag key={t.token} text={`${t.token} · ${t.count}`} color={t.atRisk ? 'red' : 'blue'} />
                    ))}
                  </Inline>
                )}
                <Text size="small" color="color.text.subtlest">
                  {data.meta && data.meta.lastScanAt
                    ? `Last scan ${fmtDate(data.meta.lastScanAt)} · ${data.meta.scannedComments || 0} comments read`
                    : 'No scan yet'}
                </Text>
              </Stack>
            </Inline>

            <Inline space="space.150" alignBlock="center">
              <Box xcss={{ minWidth: '280px' }}>
                <Textfield placeholder="Search decisions, issue keys, people…" value={query} onChange={(e) => setQuery(e.value)} />
              </Box>
              <Box xcss={{ minWidth: '220px' }}>
                <Select options={STATUS_FILTERS} value={filter} onChange={setFilter} />
              </Box>
              <Text size="small" color="color.text.subtlest">{`${visible.length} shown`}</Text>
            </Inline>

            <Stack space="space.100">
              {visible.length === 0 ? (
                <Text size="small" color="color.text.subtlest">Nothing matches this filter.</Text>
              ) : (
                visible.map((d) => (
                  <DecisionRow key={d.id} decision={d} onOpen={openDetail} onConfirm={confirm} />
                ))
              )}
            </Stack>
          </Stack>
        )}
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
