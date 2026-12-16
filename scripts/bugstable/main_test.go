package main

import (
	"encoding/json"
	"testing"
)

// issue decodes a node shaped like the GraphQL response for an open issue
// with the given timeline items.
func issue(t *testing.T, timeline string) node {
	t.Helper()
	var n node
	raw := `{"__typename":"Issue","state":"OPEN","stateReason":null,
		"closedByPullRequestsReferences":{"nodes":[]},
		"timelineItems":{"nodes":` + timeline + `}}`
	if err := json.Unmarshal([]byte(raw), &n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestStatus(t *testing.T) {
	cases := []struct {
		name, timeline, want string
	}{
		{
			// wasp-lang/open-saas#796 on 2026-12-16: one comment from a user with no
			// role in the repository, offering a patch.
			name:     "community comment is not a maintainer reply",
			timeline: `[{"__typename":"IssueComment","createdAt":"2026-12-16T03:25:56Z","authorAssociation":"NONE","author":{"login":"Kadafimuamar","__typename":"User"}}]`,
			want:     "Community comment",
		},
		{
			// getpaykit/paykit#222: Linear's bot links the issue to the tracker.
			name:     "bot comment is ignored",
			timeline: `[{"__typename":"IssueComment","createdAt":"2026-12-16T00:52:00Z","authorAssociation":"NONE","author":{"login":"linear","__typename":"Bot"}}]`,
			want:     "Awaiting response",
		},
		{
			name:     "reporter's own comment is ignored",
			timeline: `[{"__typename":"IssueComment","createdAt":"2026-12-16T01:00:00Z","authorAssociation":"NONE","author":{"login":"Leo-Zh9","__typename":"User"}}]`,
			want:     "Awaiting response",
		},
		{
			name:     "member comment is a maintainer reply",
			timeline: `[{"__typename":"IssueComment","createdAt":"2026-12-16T05:00:00Z","authorAssociation":"MEMBER","author":{"login":"maintainer","__typename":"User"}}]`,
			want:     "Maintainer replied",
		},
		{
			name: "maintainer reply outranks a community comment",
			timeline: `[{"__typename":"IssueComment","createdAt":"2026-12-16T03:25:56Z","authorAssociation":"NONE","author":{"login":"Kadafimuamar","__typename":"User"}},
				{"__typename":"IssueComment","createdAt":"2026-12-16T05:00:00Z","authorAssociation":"COLLABORATOR","author":{"login":"maintainer","__typename":"User"}}]`,
			want: "Maintainer replied",
		},
		{
			name:     "label from a person is triage",
			timeline: `[{"__typename":"LabeledEvent","createdAt":"2026-12-16T06:00:00Z","actor":{"login":"maintainer","__typename":"User"}}]`,
			want:     "Triaged",
		},
		{
			name:     "open pull request referencing the issue",
			timeline: `[{"__typename":"CrossReferencedEvent","createdAt":"2026-12-16T07:00:00Z","actor":{"login":"someone","__typename":"User"},"source":{"__typename":"PullRequest","state":"OPEN"}}]`,
			want:     "Fix in progress",
		},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, _, _ := status(issue(t, c.timeline))
			if got != c.want {
				t.Fatalf("status = %q, want %q", got, c.want)
			}
		})
	}
}
