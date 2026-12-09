import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Stack,
  Inline,
  Heading,
  Text,
  Button,
  Lozenge,
  TextArea,
  SectionMessage,
  Spinner,
  Tag
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

const LOZENGE = { active: 'success', superseded: 'default', reversed: 'danger' };

function fmtDate(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch (e) {
    return '';
  }
}

const App = () => {
  const [issueKey, setIssueKey] = useState(null);
  const [projectKey, setProjectKey] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);
  const [lastRecorded, setLastRecorded] = useState(null);

  const load = useCallback(async (issue, project) => {
    try {
      const res = await invoke('getIssueContext', { issueKey: issue, projectKey: project });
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
      const issue =
        (ctx && ctx.extension && ctx.extension.issue && ctx.extension.issue.key) ||
        (ctx && ctx.platformContext && ctx.platformContext.issueKey) ||
        null;
      const project =
        (ctx && ctx.extension && ctx.extension.project && ctx.extension.project.key) ||
        (issue && issue.split('-')[0]) ||
        null;
      if (!issue) {
        setError('Open this panel from a Jira issue.');
        setLoading(false);
        return;
      }
      setIssueKey(issue);
      setProjectKey(project);
      load(issue, project);
    });
  }, [load]);

  const record = async () => {
    if (!text.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await invoke('recordDecision', { issueKey, projectKey, text });
      if (res && res.error) {
        setError(res.error);
      } else {
        setNotice('Decision recorded in the ledger.');
        setLastRecorded(text.trim());
        setText('');
        await load(issueKey, projectKey);
      }
    } catch (err) {
      setError(String(err && err.message ? err.message : err));
    } finally {
      setSaving(false);
    }
  };

  const postToJira = async () => {
    if (!lastRecorded) return;
    try {
      const res = await invoke('logDecision', {
        issueKey,
        text: `Decision (recorded by Threadline): ${lastRecorded}`
      });
      if (res && res.error) setError(res.error);
      else setNotice('Posted as a comment on this issue.');
    } catch (err) {
      setError(String(err && err.message ? err.message : err));
    }
  };

  if (loading) {
    return (
      <Box padding="space.150">
        <Inline space="space.100" alignBlock="center">
          <Spinner size="small" />
          <Text size="small">Loading decisions…</Text>
        </Inline>
      </Box>
    );
  }

  const decisions = (data && data.decisions) || [];
  const atRisk = (data && data.atRisk) || 0;

  return (
    <Box padding="space.100">
      <Stack space="space.150">
        <Inline spread="space-between" alignBlock="center">
          <Inline space="space.075" alignBlock="center">
            <Heading size="small">Threadline</Heading>
            <Text size="small" color="color.text.subtlest">
              {decisions.length ? `${decisions.length} decision${decisions.length === 1 ? '' : 's'} on this issue` : 'No decisions yet'}
            </Text>
          </Inline>
          {atRisk > 0 ? <Tag text={`${atRisk} ${atRisk === 1 ? 'needs' : 'need'} review`} color="red" /> : null}
        </Inline>

        {error ? (
          <SectionMessage appearance="error" title="Error">
            <Text size="small">{error}</Text>
          </SectionMessage>
        ) : null}

        {notice ? (
          <SectionMessage appearance="success" title="Saved">
            <Stack space="space.075">
              <Text size="small">{notice}</Text>
              {lastRecorded ? (
                <Button appearance="subtle" onClick={postToJira}>
                  Also post as Jira comment
                </Button>
              ) : null}
            </Stack>
          </SectionMessage>
        ) : null}

        <Stack space="space.100">
          {decisions.length === 0 ? (
            <Text size="small" color="color.text.subtlest">
              Threadline has not captured a commitment on this issue yet. Record one below, or write it in a comment and it will be picked up.
            </Text>
          ) : (
            decisions.map((d) => (
              <Box
                key={d.id}
                padding="space.100"
                xcss={{ borderWidth: '1px', borderStyle: 'solid', borderColor: 'color.border', borderRadius: 'border.radius.100' }}
              >
                <Stack space="space.050">
                  <Inline space="space.075" alignBlock="center">
                    <Lozenge appearance={LOZENGE[d.status] || 'default'}>{d.status}</Lozenge>
                    <Text size="small" color="color.text.subtlest">
                      {`${d.authorName} · ${fmtDate(d.createdAt)}`}
                    </Text>
                  </Inline>
                  <Text size="small">{d.text}</Text>
                  {d.riskReason ? (
                    <Text size="small" color="color.text.warning">{d.riskReason}</Text>
                  ) : null}
                </Stack>
              </Box>
            ))
          )}
        </Stack>

        <Stack space="space.075">
          <Text size="small" weight="medium">Record a decision</Text>
          <TextArea
            placeholder="e.g. We decided to keep the legacy import path until KAN-12 ships."
            value={text}
            onChange={(e) => setText(e.value)}
            minimumRows={2}
          />
          <Inline space="space.075">
            <Button appearance="primary" onClick={record} isDisabled={saving || !text.trim()}>
              {saving ? 'Saving…' : 'Add to ledger'}
            </Button>
            <Text size="small" color="color.text.subtlest">
              {data && data.scanned ? '' : 'This project has not been scanned yet.'}
            </Text>
          </Inline>
        </Stack>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
