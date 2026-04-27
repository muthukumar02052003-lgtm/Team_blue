package com.learnhub.controller;

import com.learnhub.dto.CourseRequestDTO;
import com.learnhub.model.Course;
import com.learnhub.model.Question;
import com.learnhub.model.Section;
import com.learnhub.model.User;
import com.learnhub.repository.CourseRepository;
import com.learnhub.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.Optional;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/courses")
@Transactional
public class CourseController {

    @Autowired
    private CourseRepository courseRepository;
    
    @Autowired
    private UserRepository userRepository;

    @GetMapping
    public List<Course> getAllCourses() {
        return courseRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Course> getCourseById(@PathVariable UUID id) {
        return courseRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> createCourse(@Valid @RequestBody CourseRequestDTO request) {
        // Validate required fields
        if (request.getName() == null || request.getName().trim().isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        if (request.getDesc() == null || request.getDesc().trim().isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        if (request.getSections() == null || request.getSections().isEmpty()) {
            return ResponseEntity.badRequest().build();
        }

        Optional<Course> existingCourse = courseRepository.findByNameIgnoreCase(request.getName().trim());
        if (existingCourse.isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Course with this name already exists. Please update the existing course instead."));
        }

        // Validate questions count
        if (request.getQuestions() == null || request.getQuestions().size() != 10) {
            return ResponseEntity.badRequest().body(Map.of("message", "Course must contain exactly 10 assessment questions."));
        }

        // Validate sections and their durations
        int totalDuration = 0;
        for (CourseRequestDTO.SectionDTO section : request.getSections()) {
            if (section.getName() == null || section.getName().trim().isEmpty()) {
                return ResponseEntity.badRequest().build();
            }
            if (section.getFileName() == null || section.getFileName().trim().isEmpty()) {
                return ResponseEntity.badRequest().build();
            }
            if (section.getDurationMins() == null || section.getDurationMins() <= 0) {
                return ResponseEntity.badRequest().build();
            }
            totalDuration += section.getDurationMins();
        }

        Course course = new Course();
        course.setName(request.getName().trim());
        course.setDescription(request.getDesc().trim());
        course.setDurationMins(totalDuration);

        if(request.getCreatedBy() != null) {
            userRepository.findById(request.getCreatedBy()).ifPresent(course::setCreatedBy);
        }

        if (request.getSections() != null) {
            int order = 1;
            for (CourseRequestDTO.SectionDTO sdto : request.getSections()) {
                Section section = new Section();
                section.setName(sdto.getName().trim());
                section.setPptUrl(sdto.getFileName().trim());
                section.setDurationMins(sdto.getDurationMins());
                section.setOrderIndex(order++);
                section.setCourse(course);
                course.getSections().add(section);
            }
        }

        if (request.getQuestions() != null) {
            for (CourseRequestDTO.QuestionDTO qdto : request.getQuestions()) {
                Question question = new Question();
                question.setQuestionText(qdto.getText());
                question.setOptionA(qdto.getA());
                question.setOptionB(qdto.getB());
                question.setOptionC(qdto.getC());
                question.setOptionD(qdto.getD());
                question.setCorrectOption(qdto.getCorrect());
                question.setCourse(course);
                course.getQuestions().add(question);
            }
        }

        Course savedCourse = courseRepository.save(course);
        return ResponseEntity.ok(savedCourse);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateCourse(@PathVariable UUID id, @Valid @RequestBody CourseRequestDTO request) {
        Optional<Course> existingByName = courseRepository.findByNameIgnoreCase(request.getName().trim());
        if (existingByName.isPresent() && !existingByName.get().getId().equals(id)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Another course with this name already exists."));
        }

        return courseRepository.findById(id).map(course -> {
            course.setName(request.getName().trim());
            course.setDescription(request.getDesc().trim());

            // Calculate total duration from sections
            int totalDuration = 0;
            if (request.getSections() != null) {
                for (CourseRequestDTO.SectionDTO section : request.getSections()) {
                    if (section.getDurationMins() != null && section.getDurationMins() > 0) {
                        totalDuration += section.getDurationMins();
                    }
                }
            }
            course.setDurationMins(totalDuration);

            course.getSections().clear();
            course.getQuestions().clear();
            courseRepository.flush(); // Force DELETE statements before new INSERTs

            if (request.getSections() != null) {
                int order = 1;
                for (CourseRequestDTO.SectionDTO sdto : request.getSections()) {
                    Section section = new Section();
                    section.setName(sdto.getName());
                    section.setPptUrl(sdto.getFileName());
                    section.setDurationMins(sdto.getDurationMins());
                    section.setOrderIndex(order++);
                    section.setCourse(course);
                    course.getSections().add(section);
                }
            }

            if (request.getQuestions() != null) {
                for (CourseRequestDTO.QuestionDTO qdto : request.getQuestions()) {
                    Question question = new Question();
                    question.setQuestionText(qdto.getText());
                    question.setOptionA(qdto.getA());
                    question.setOptionB(qdto.getB());
                    question.setOptionC(qdto.getC());
                    question.setOptionD(qdto.getD());
                    question.setCorrectOption(qdto.getCorrect());
                    question.setCourse(course);
                    course.getQuestions().add(question);
                }
            }

            Course savedCourse = courseRepository.save(course);
            return ResponseEntity.ok(savedCourse);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCourse(@PathVariable UUID id) {
        if (!courseRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        courseRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
