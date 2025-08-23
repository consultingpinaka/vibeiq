export interface User {
  id: string;
  email: string;
  contactNumber?: string;
  name: string;
  age: number;
  dateOfBirth: Date;
  sex: 'male' | 'female' | 'other';
  currentJob: string;
  location: string;
  nativeCountry: string;
  hobbies?: string;
  moreAboutYou?: string;
  onboardingCompleted: boolean;
  relationshipStatus: 'single' | 'dating' | 'engaged' | 'married' | 'complicated';
  partnerName?: string;
  relationshipDuration?: string;
  additionalDetails?: string;
  createdAt: Date;
}

export interface Person {
  id: string;
  userId: string;
  name: string;
  age: number;
  relationshipType: 'romantic' | 'work_colleague' | 'friendship' | 'other';
  moreAboutPerson?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PersonAnalysis {
  id: string;
  userId: string;
  personId: string;
  chatScreenshots: string[];
  chatTextFileUrl?: string;
  additionalDetails?: string;
  analysisResult?: any;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}
export interface AnalysisRequest {
  id: string;
  userId: string;
  messages: string[];
  screenshots: string[];
  createdAt: Date;
}

export interface AnalysisResult {
  id: string;
  requestId: string;
  probability: number;
  detailedAnalysis: string;
  suggestiveSteps: string[];
  improvementActions: string[];
  overallScore: number;
  strengths: string[];
  concerns: string[];
  createdAt: Date;
  individualPersonalityAnalysis?: {
    personalityTraits: string[];
    communicationStyle: string;
    emotionalIntelligence: number;
    attachmentStyle: string;
    keyCharacteristics: string[];
  };
  interestAnalysis?: {
    signsOfInterest: string[];
    signsOfLimitations: string[];
    neutralityIndicators: string[];
    overallInterestLevel: string;
  };
  probabilityOfRomanticRelationship?: {
    keyFactorsFavoringRomance: string[];
    factorsCautioning: string[];
    probabilityEstimate: number;
    timelineAssessment: string;
  };
  finalTips?: {
    strengths: string[];
    areasOfConcern: string[];
    immediateActions: string[];
    communicationAdvice: string[];
    thingsToAvoid: string[];
    longTermStrategy: string;
  };
}