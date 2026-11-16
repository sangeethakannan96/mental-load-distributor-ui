
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AiService } from 'src/app/services/ai.service';

@Component({
  selector: 'app-approved-plan',
  templateUrl: './approved-plan.component.html',
  styleUrls: ['./approved-plan.component.css']
})
export class ApprovedPlanComponent implements OnInit {

  approvedPlan: any = null;
  dailyItems: any[] = [];
  weeklyItems: any[] = [];
  monthlyItems: any[] = [];
  otherItems: any[] = [];

  isLoading = true;
  errorMessage = '';
  deletingItemId: string | null = null;
  editingItem: any = null;
isSaving = false;
editErrorMessage = '';

  constructor(
    private aiService: AiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadApprovedPlan();
  }

  loadApprovedPlan(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.aiService.getApprovedPlan().subscribe({
      next: (response: any) => {
        this.approvedPlan = response;

        const items = response.items ?? [];

        this.dailyItems = items.filter(
          (item: any) => item.recurrence === 'Daily'
        );

        this.weeklyItems = items.filter(
          (item: any) => item.recurrence === 'Weekly'
        );

        this.monthlyItems = items.filter(
          (item: any) => item.recurrence === 'Monthly'
        );

        this.otherItems = items.filter(
          (item: any) =>
            !['Daily', 'Weekly', 'Monthly']
              .includes(item.recurrence)
        );

        this.isLoading = false;
      },
      error: (error: any) => {
        this.isLoading = false;

        this.errorMessage =
          error.status === 404
            ? 'No approved household plan was found.'
            : 'Unable to load the approved plan. Please try again.';
      }
    });
  }

  deletePlanItem(item: any): void {
    const confirmed = window.confirm(
      `Are you sure you want to remove "${item.title}" from your household plan? ` +
      'This will not delete its existing task history.'
    );

    if (!confirmed) {
      return;
    }

    this.deletingItemId = item.id;

    this.aiService.deleteApprovedPlanItem(item.id).subscribe({
      next: () => {
        this.deletingItemId = null;
        this.loadApprovedPlan();
      },
      error: (error: any) => {
        this.deletingItemId = null;

        console.error('Failed to delete plan item:', error);

        window.alert(
          error.error?.message ||
          'Unable to delete this responsibility. Please try again.'
        );
      }
    });
  }

  

startEditing(item: any): void {
  const categoryValues: { [key: string]: number } = {
    Household: 0,
    Childcare: 1,
    Cooking: 2,
    Shopping: 3,
    Planning: 4,
    Finance: 5,
    Health: 6,
    School: 7,
    Work: 8,
    Other: 9
  };

  const recurrenceValues: { [key: string]: number } = {
    None: 0,
    Daily: 1,
    Weekly: 2,
    Monthly: 3
  };

  this.editingItem = {
    ...item,
    title: item.title ?? '',
    description: item.description ?? '',
    category: categoryValues[item.category] ?? 9,
    recurrence: recurrenceValues[item.recurrence] ?? 0,
    estimatedMinutes: item.estimatedMinutes ?? 0,
    suggestedAssigneeRole: item.suggestedAssigneeRole ?? ''
  };

  this.editErrorMessage = '';
}


cancelEditing(): void {
  this.editingItem = null;
  this.editErrorMessage = '';
}

saveEditedItem(): void {
  if (!this.editingItem || this.isSaving) {
    return;
  }

  if (!this.editingItem.title.trim()) {
    this.editErrorMessage = 'Title is required.';
    return;
  }

  const request = {
    title: this.editingItem.title.trim(),
    description: this.editingItem.description,
    category: this.editingItem.category,
    recurrence: this.editingItem.recurrence,
    estimatedMinutes: Number(this.editingItem.estimatedMinutes),
    suggestedAssigneeRole: this.editingItem.suggestedAssigneeRole
  };

  this.isSaving = true;
  this.editErrorMessage = '';

  this.aiService.updateApprovedPlanItem(
    this.editingItem.id,
    request
  ).subscribe({
    next: () => {
      this.isSaving = false;
      this.editingItem = null;
      this.loadApprovedPlan();
    },
    error: (error: any) => {
      this.isSaving = false;
      this.editErrorMessage =
        error.error?.message ||
        'Unable to update this responsibility. Please try again.';
    }
  });
}

  goToTasks(): void {
    this.router.navigate(['/tasks']);
  }
}
