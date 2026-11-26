import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SuggestedTask } from '../models/suggested-task';

export interface GenerateDailyPlanRequest {
  prompt: string;
  planDate: string | null;
}

export interface GenerateWeeklyPlanRequest {
  prompt: string;
  weekStartDate: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AiService {

   private apiUrl =
    'https://localhost:44334/api/ai';

  constructor(
    private http: HttpClient
  ) { }

generatehouseholdPlan(changeInstructions: string) {

  return this.http.post<any>(
    `${this.apiUrl}/generate-household-plan`,
    {
      changeInstructions: changeInstructions?.trim() || null
    }
  );
}

generateEventPlan(prompt: string) {

  return this.http.post<SuggestedTask[]>(

    `${this.apiUrl}/generate-event-plan`,

    {
      prompt: prompt
    }

  );

}


generateDailyPlan(request: GenerateDailyPlanRequest) {

  return this.http.post<SuggestedTask[]>(

    `${this.apiUrl}/generate-daily-plan`,

    request

  );

}


generateWeeklyPlan(request: GenerateWeeklyPlanRequest) {

  return this.http.post<SuggestedTask[]>(

    `${this.apiUrl}/generate-weekly-plan`,

    request

  );

}

generateMonthlyPlan(prompt: string) {

  return this.http.post<SuggestedTask[]>(
    `${this.apiUrl}/generate-monthly-plan`,
    {
      prompt: prompt
    }
  );

}

approveSuggestions(suggestions: SuggestedTask[]) {

  return this.http.post(
    `${this.apiUrl}/approve-suggestions`,
    {
      suggestions
    }
  );
}

approveAdhocSuggestions(suggestions: SuggestedTask[]) {
  return this.http.post(
    `${this.apiUrl}/approve-adhoc-suggestions`,
    {
      suggestions
    }
  );
}

analyzeReflection(content: string) {

  return this.http.post<any>(
    `${this.apiUrl}/analyze-reflection`,
    {
      content: content
    }
  );

}


getApprovedPlan() {
  return this.http.get<any>(
    `${this.apiUrl}/approved-plan`
  );
}


deleteApprovedPlanItem(itemId: string) {
  return this.http.delete(
    `${this.apiUrl}/approved-plan/items/${itemId}`
  );
}



updateApprovedPlanItem(itemId: string, request: any) {
  return this.http.put(
    `${this.apiUrl}/approved-plan/items/${itemId}`,
    request
  );
}


refineSuggestions(
  suggestions: SuggestedTask[],
  refinementInstructions: string
) {
  return this.http.post<SuggestedTask[]>(
    `${this.apiUrl}/refine-suggestions`,
    {
      suggestions,
      refinementInstructions
    }
  );
}

  
}
