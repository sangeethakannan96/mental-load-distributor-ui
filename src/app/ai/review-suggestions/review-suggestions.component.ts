import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { SuggestedTask } from 'src/app/models/suggested-task';
import { AiService } from 'src/app/services/ai.service';
import { NotificationService } from 'src/app/services/notification.service';

@Component({
  selector: 'app-review-suggestions',
  templateUrl: './review-suggestions.component.html',
  styleUrls: ['./review-suggestions.component.css']
})
export class ReviewSuggestionsComponent implements OnInit {


  suggestions: SuggestedTask[] = [];
  selectedSuggestions: SuggestedTask[] = [];
  refinementInstructions = '';
  isRefining = false;
  isDailyPlan = false;
  isWeeklyPlan = false;
  isMonthlyPlan = false;
  isEventPlan = false;
  isApproving = false;

constructor(
  private aiService: AiService,
  private notificationService: NotificationService,
  private router: Router
) {}


  ngOnInit() {

  const reviewMode = sessionStorage.getItem('suggestionReviewMode');
  this.isDailyPlan = reviewMode === 'daily';
  this.isWeeklyPlan = reviewMode === 'weekly';
  this.isMonthlyPlan = reviewMode === 'monthly';
  this.isEventPlan = reviewMode === 'event';

  const stored =
    sessionStorage.getItem(
      'suggestions'
    );

  if (stored) {

    this.suggestions =
      JSON.parse(stored)
        .map((s: SuggestedTask) => ({
          ...s,
          selected: true
        }));
  }
}



createTasks() {

  if (this.isApproving) {
    return;
  }

  const selected =
    this.suggestions
      .filter(s => s.selected)
      .map(s => ({

        ...s,

        startDate: this.formatDate(s.startDate)

      }));

  if (selected.length === 0) {

    this.notificationService.error(
      'Please select at least one task'
    );

    return;
  }

  this.isApproving = true;
  const isAdhocPlan =
    this.isDailyPlan || this.isWeeklyPlan || this.isMonthlyPlan || this.isEventPlan;
  const approval = isAdhocPlan
    ? this.aiService.approveAdhocSuggestions(selected)
    : this.aiService.approveSuggestions(selected);

  approval.subscribe({
    next: () => {
      this.notificationService.success(
        isAdhocPlan
          ? `${this.planName} plan tasks created successfully!`
          : 'Household plan approved successfully!'
      );

      sessionStorage.removeItem(
        'suggestions'
      );
      sessionStorage.removeItem('suggestionReviewMode');

      if (isAdhocPlan) {
        const planDate = sessionStorage.getItem('suggestionPlanDate');
        sessionStorage.removeItem('suggestionPlanDate');
        const tab = this.isEventPlan
          ? 'events'
          : this.isWeeklyPlan
            ? 'weekly'
            : this.isMonthlyPlan
              ? 'monthly'
              : 'daily';
        this.router.navigate(
          ['/ai-assistant'],
          { queryParams: planDate ? { tab, date: planDate } : { tab } }
        );
        return;
      }

      sessionStorage.removeItem('suggestionPlanDate');
      this.router.navigate(['/approved-plan']);
    },
    error: () => {
      this.isApproving = false;
      this.notificationService.error(
        isAdhocPlan
          ? `Unable to create the selected ${this.planName.toLowerCase()} tasks. Please try again.`
          : 'Unable to approve the household plan. Please try again.'
      );
    }
  });
}



refineSuggestions() {
  const instructions = this.refinementInstructions.trim();

  if (!instructions) {
    this.notificationService.error(
      'Please enter what you would like to change.'
    );
    return;
  }

  if (this.suggestions.length === 0) {
    this.notificationService.error('No suggestions available to refine.');
    return;
  }

  this.isRefining = true;

  this.aiService
    .refineSuggestions(this.suggestions, instructions)
    .subscribe({
      next: (refinedSuggestions) => {
        if (!refinedSuggestions || refinedSuggestions.length === 0) {
          this.notificationService.error(
            'AI returned no suggestions. Your existing suggestions are unchanged.'
          );
          return;
        }

        // Preserve the user's selection for existing suggestions.
        const selectionById = new Map(
          this.suggestions
            .filter(s => s.approvedPlanItemId)
            .map(s => [s.approvedPlanItemId, s.selected])
        );

        this.suggestions = refinedSuggestions.map(suggestion => ({
          ...suggestion,
          selected: suggestion.approvedPlanItemId
            ? selectionById.get(suggestion.approvedPlanItemId) ?? true
            : true
        }));

        sessionStorage.setItem(
          'suggestions',
          JSON.stringify(this.suggestions)
        );

        this.refinementInstructions = '';
        this.notificationService.success(
          'Suggestions refined successfully. Review them before approving.'
        );
      },
      error: (error) => {
        console.error('Error refining suggestions:', error);
        this.notificationService.error(
          'Unable to refine suggestions. Please try again.'
        );
      },
      complete: () => {
        this.isRefining = false;
      }
    });
}


get planName(): string {
  if (this.isEventPlan) return 'Event';
  if (this.isMonthlyPlan) return 'Monthly';
  if (this.isWeeklyPlan) return 'Weekly';
  return 'Daily';
}

private formatDate(date: any): string | null {

  if (!date) {
    return null;
  }

  // Already a yyyy-MM-dd string
  if (typeof date === 'string') {
    return date.substring(0, 10);
  }

  // Convert Date object
  const year = date.getFullYear();

  const month =
    String(date.getMonth() + 1).padStart(2, '0');

  const day =
    String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

}
