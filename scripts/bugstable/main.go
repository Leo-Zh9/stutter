// Command bugstable reads findings/bugs.json, asks GitHub for the current state
// of each filed report, and rewrites the table between the bugs markers in
// README.md. It needs a token in GITHUB_TOKEN (any token that can read public
// repositories) because it uses the GraphQL API.
//
// usage: go run ./scripts/bugstable [-bugs findings/bugs.json] [-readme README.md]
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	owner      = "Leo-Zh9"
	startMark  = "<!-- bugs:start -->"
	endMark    = "<!-- bugs:end -->"
	graphqlURL = "https://api.github.com/graphql"
)

type entry struct {
	Project string `json:"project"`
	Repo    string `json:"repo"`
	Number  int    `json:"number"`
	Kind    string `json:"kind"`
	Bug     string `json:"bug"`
	Filed   string `json:"filed"`
	Fault   string `json:"fault"`
	Doc     string `json:"doc"`
}

type actor struct {
	Login    string `json:"login"`
	Typename string `json:"__typename"`
}

type item struct {
	Typename    string `json:"__typename"`
	CreatedAt   string `json:"createdAt"`
	Association string `json:"authorAssociation"`
	Actor       *actor `json:"actor"`
	Author      *actor `json:"author"`
	Source      *struct {
		Typename string `json:"__typename"`
		State    string `json:"state"`
	} `json:"source"`
}

type node struct {
	Typename       string `json:"__typename"`
	State          string `json:"state"`
	StateReason    string `json:"stateReason"`
	IsDraft        bool   `json:"isDraft"`
	Merged         bool   `json:"merged"`
	ReviewDecision string `json:"reviewDecision"`
	ClosedBy       *struct {
		Nodes []struct {
			Merged bool `json:"merged"`
		} `json:"nodes"`
	} `json:"closedByPullRequestsReferences"`
	Timeline struct {
		Nodes []item `json:"nodes"`
	} `json:"timelineItems"`
}

const query = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issueOrPullRequest(number: $number) {
      __typename
      ... on Issue {
        state stateReason
        closedByPullRequestsReferences(first: 20, includeClosedPrs: true) { nodes { merged } }
        timelineItems(first: 100, itemTypes: [ISSUE_COMMENT, CROSS_REFERENCED_EVENT, LABELED_EVENT, ASSIGNED_EVENT, MILESTONED_EVENT]) { nodes { ...events } }
      }
      ... on PullRequest {
        state isDraft merged reviewDecision
        timelineItems(first: 100, itemTypes: [ISSUE_COMMENT, PULL_REQUEST_REVIEW, LABELED_EVENT, ASSIGNED_EVENT, MILESTONED_EVENT]) { nodes { ...events } }
      }
    }
  }
}
fragment events on Node {
  __typename
  ... on IssueComment { createdAt authorAssociation author { login __typename } }
  ... on PullRequestReview { createdAt authorAssociation author { login __typename } }
  ... on LabeledEvent { createdAt actor { login __typename } }
  ... on AssignedEvent { createdAt actor { login __typename } }
  ... on MilestonedEvent { createdAt actor { login __typename } }
  ... on CrossReferencedEvent { createdAt actor { login __typename } source { __typename ... on PullRequest { state } } }
}`

func fetch(token string, e entry) (node, error) {
	ownerName := strings.SplitN(e.Repo, "/", 2)
	body, _ := json.Marshal(map[string]any{
		"query":     query,
		"variables": map[string]any{"owner": ownerName[0], "name": ownerName[1], "number": e.Number},
	})
	req, _ := http.NewRequest("POST", graphqlURL, bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := (&http.Client{Timeout: 30 * time.Second}).Do(req)
	if err != nil {
		return node{}, err
	}
	defer resp.Body.Close()
	var out struct {
		Data struct {
			Repository struct {
				Node node `json:"issueOrPullRequest"`
			} `json:"repository"`
		} `json:"data"`
		Errors []struct {
			Message string `json:"message"`
		} `json:"errors"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return node{}, fmt.Errorf("%s#%d: HTTP %d: %w", e.Repo, e.Number, resp.StatusCode, err)
	}
	if len(out.Errors) > 0 {
		return node{}, fmt.Errorf("%s#%d: %s", e.Repo, e.Number, out.Errors[0].Message)
	}
	return out.Data.Repository.Node, nil
}

// outside reports whether an event comes from someone other than the reporter
// and is not a bot.
func outside(a *actor) bool {
	return a != nil && a.Login != owner && a.Typename != "Bot"
}

// maintainer reports whether a comment or review comes from someone with a role
// in the repository. GitHub records it on the comment as authorAssociation.
func maintainer(association string) bool {
	switch association {
	case "OWNER", "MEMBER", "COLLABORATOR":
		return true
	}
	return false
}

// status derives a status from what GitHub exposes, in priority order.
func status(n node) (st, last string, comments int) {
	for _, it := range n.Timeline.Nodes {
		who := it.Actor
		if who == nil {
			who = it.Author
		}
		if !outside(who) {
			continue
		}
		if it.Typename == "IssueComment" || it.Typename == "PullRequestReview" {
			comments++
		}
		if it.CreatedAt > last {
			last = it.CreatedAt
		}
	}
	if n.Typename == "PullRequest" {
		switch {
		case n.Merged:
			return "Fixed (merged)", last, comments
		case n.State == "CLOSED":
			return "Closed", last, comments
		case n.ReviewDecision == "APPROVED":
			return "Approved", last, comments
		case n.ReviewDecision == "CHANGES_REQUESTED":
			return "Changes requested", last, comments
		case n.IsDraft:
			return "Draft", last, comments
		default:
			return "Open", last, comments
		}
	}
	if n.State == "CLOSED" {
		if n.StateReason == "COMPLETED" {
			return "Fixed", last, comments
		}
		return "Closed, not planned", last, comments
	}
	if n.ClosedBy != nil {
		for _, pr := range n.ClosedBy.Nodes {
			if pr.Merged {
				return "Fixed", last, comments
			}
		}
	}
	var openFix, triaged, replied, community bool
	for _, it := range n.Timeline.Nodes {
		switch it.Typename {
		case "CrossReferencedEvent":
			if it.Source != nil && it.Source.Typename == "PullRequest" && it.Source.State == "OPEN" {
				openFix = true
			}
		case "LabeledEvent", "AssignedEvent", "MilestonedEvent":
			// Only people with triage rights can label, assign or set a milestone.
			if outside(it.Actor) {
				triaged = true
			}
		case "IssueComment":
			if outside(it.Author) {
				if maintainer(it.Association) {
					replied = true
				} else {
					community = true
				}
			}
		}
	}
	switch {
	case openFix:
		return "Fix in progress", last, comments
	case triaged:
		return "Triaged", last, comments
	case replied:
		return "Maintainer replied", last, comments
	case community:
		return "Community comment", last, comments
	default:
		return "Awaiting response", last, comments
	}
}

func main() {
	bugsPath := flag.String("bugs", "findings/bugs.json", "list of filed reports")
	readmePath := flag.String("readme", "README.md", "file holding the bugs markers")
	flag.Parse()
	token := os.Getenv("GITHUB_TOKEN")
	if token == "" {
		log.Fatal("GITHUB_TOKEN is not set")
	}
	raw, err := os.ReadFile(*bugsPath)
	if err != nil {
		log.Fatal(err)
	}
	var entries []entry
	if err := json.Unmarshal(raw, &entries); err != nil {
		log.Fatal(err)
	}

	var b strings.Builder
	b.WriteString("| Project | Bug | Link | Filed | Status | Last activity |\n|---|---|---|---|---|---|\n")
	for _, e := range entries {
		n, err := fetch(token, e)
		if err != nil {
			log.Fatal(err)
		}
		st, last, comments := status(n)
		activity := "none yet"
		if last != "" {
			activity = last[:10]
		}
		if comments > 0 {
			activity += fmt.Sprintf(" (%d comment%s)", comments, map[bool]string{true: "", false: "s"}[comments == 1])
		}
		kind := "#"
		if e.Kind == "pr" {
			kind = "PR #"
		}
		project := e.Project
		if e.Doc != "" {
			project = fmt.Sprintf("[%s](%s)", e.Project, e.Doc)
		}
		fmt.Fprintf(&b, "| %s | %s | [%s%d](https://github.com/%s/%s/%d) | %s | %s | %s |\n",
			project, e.Bug, kind, e.Number, e.Repo, map[bool]string{true: "pull", false: "issues"}[e.Kind == "pr"], e.Number, e.Filed, st, activity)
	}

	readme, err := os.ReadFile(*readmePath)
	if err != nil {
		log.Fatal(err)
	}
	s := string(readme)
	i, j := strings.Index(s, startMark), strings.Index(s, endMark)
	if i < 0 || j < i {
		log.Fatalf("%s: markers %s and %s not found", *readmePath, startMark, endMark)
	}
	out := s[:i+len(startMark)] + "\n" + b.String() + s[j:]
	if out == s {
		return
	}
	if err := os.WriteFile(*readmePath, []byte(out), 0o644); err != nil {
		log.Fatal(err)
	}
}
